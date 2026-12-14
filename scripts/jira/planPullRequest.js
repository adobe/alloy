/*
Copyright 2026 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

// @ts-check

/* eslint-disable no-await-in-loop -- GitHub calls run one at a time on purpose: it keeps the request rate low. */

/**
 * Plans the Jira changes for one PR and decides Ticket check, from the
 * tickets that people with write access link and mention (references.js).
 * Reads GitHub only, never Jira: it runs on a GitHub-hosted runner, with
 * code from main (ADR 0005).
 */

import { EXEMPT_AUTHORS, MAIN_BRANCH } from "./config.js";
import {
  PR_STATE,
  classifyPullRequest,
  statusForPullRequest,
} from "./status.js";
import {
  affectedPackages,
  nextVersionName,
  parseChangesetPackages,
  releaseNamesFor,
} from "./versions.js";

/**
 * @typedef {import("./githubClient.js").GithubClient} GithubClient
 * @typedef {import("./applyChanges.js").JiraChange} JiraChange
 * @typedef {import("./references.js").TicketReferences} TicketReferences
 * @typedef {{ number: number, title: string, html_url: string, body?: string | null, state: string, draft?: boolean, merged_at?: string | null, merge_commit_sha?: string | null, base: { ref: string }, head: { sha: string, repo?: { full_name?: string } | null }, user?: { login?: string } | null }} PullRequest
 * @typedef {{ passed: boolean, title: string, summary: string }} TicketCheck
 */

export const EXAMPLE_LINK =
  "Fixes https://jira.corp.adobe.com/browse/PDCL-12345";

/**
 * Release names affected by a landed PR, from the changesets it added.
 * @param {PullRequest} pr
 * @param {{ github: GithubClient, packages: import("./versions.js").WorkspacePackage[] }} context
 * @returns {Promise<string[]>}
 */
export const affectedReleaseNames = async (pr, { github, packages }) => {
  const files = await github.listPullFiles(pr.number);
  const named = [];
  for (const file of files) {
    if (
      file.status !== "removed" &&
      /^\.changeset\/[^/]+\.md$/.test(file.filename) &&
      !/\/readme\.md$/i.test(file.filename)
    ) {
      const content = await github.getFileContent(
        file.filename,
        pr.merge_commit_sha ?? pr.head.sha,
      );
      if (content) named.push(...parseChangesetPackages(content));
    }
  }
  return releaseNamesFor(affectedPackages([...new Set(named)], packages));
};

/**
 * Plans the Jira changes for a PR and decides Ticket check.
 *
 * - Linked and mentioned tickets get a PR link, struck through if the PR was
 *   abandoned.
 * - Linked tickets move forward to the status for the PR's state (ADR 0002).
 *   An abandoned PR doesn't move them.
 * - A landed PR adds the next version of every release name it affects to
 *   its linked tickets.
 *
 * Nothing is ever removed: a ticket that the PR stops naming keeps its PR
 * link.
 *
 * @param {{
 *   pr: PullRequest,
 *   references: TicketReferences,
 *   releaseNames?: string[],
 *   repository: string,
 * }} input `releaseNames` are the release names a landed PR affects.
 * @returns {{ changes: JiraChange[], check: TicketCheck }}
 */
export const planPullRequest = ({
  pr,
  references,
  releaseNames = [],
  repository,
}) => {
  if (pr.user?.login && EXEMPT_AUTHORS.includes(pr.user.login)) {
    return {
      changes: [],
      check: {
        passed: true,
        title: "No ticket needed",
        summary: `PRs by ${pr.user.login} don't need a linked ticket.`,
      },
    };
  }

  const { linked, mentioned, ignoredLinked } = references;
  const prState = classifyPullRequest(pr, MAIN_BRANCH);
  const status = statusForPullRequest(prState);
  const link = { url: pr.html_url, resolved: prState === PR_STATE.ABANDONED };
  const addFixVersions =
    prState === PR_STATE.LANDED ? releaseNames.map(nextVersionName) : [];

  /** @type {JiraChange[]} */
  const changes = [
    ...linked.map((ticket) => ({
      ticket,
      links: [link],
      ...(status ? { status } : {}),
      ...(addFixVersions.length > 0 ? { addFixVersions } : {}),
    })),
    ...mentioned.map((ticket) => ({ ticket, links: [link] })),
  ];

  const ignored =
    ignoredLinked.length > 0
      ? `The description links ${ignoredLinked.join(", ")}, but its author doesn't have write access to ${repository}, so it doesn't count. A maintainer can link a ticket with a comment such as \`${EXAMPLE_LINK}\`.`
      : "";
  /** @type {TicketCheck} */
  let check;
  if (linked.length > 0) {
    check = {
      passed: true,
      title: `Linked to ${linked.join(", ")}`,
      summary: [
        "Jira Sync updates these tickets on the corp-connected runner.",
        ...(mentioned.length > 0
          ? [`It also links this PR from ${mentioned.join(", ")}.`]
          : []),
        ...(ignored ? [ignored] : []),
      ].join("\n\n"),
    };
  } else if (pr.state !== "open") {
    check = {
      passed: true,
      title: "PR is closed",
      summary: "Closed PRs don't need a linked ticket.",
    };
  } else {
    check = {
      passed: false,
      title: "No linked ticket",
      summary:
        ignored ||
        `Every PR needs at least one linked ticket: a closing keyword followed by a Jira link, such as \`${EXAMPLE_LINK}\`, in the description or in a comment by someone with write access to ${repository}.`,
    };
  }

  return { changes, check };
};

/**
 * Reads the record of a PR event that jira-sync-pr.yml uploads. The record
 * comes from an unprivileged run that a fork controls, so it is only a
 * pointer: everything else is read from GitHub, and a wrong number re-syncs
 * some other PR correctly.
 * @param {unknown} record
 * @returns {{ number: number }}
 */
export const readPullRequestEventRecord = (record) => {
  const { number } = /** @type {any} */ (record ?? {});
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new Error("The PR event record has no valid PR number.");
  }
  return { number };
};

/**
 * Reads the PR and the commenter from an `issue_comment` event.
 * @param {any} payload
 * @returns {{ number: number, commenter?: string }}
 */
export const readCommentEvent = (payload) => {
  if (!payload?.issue?.pull_request) {
    throw new Error("The comment isn't on a PR.");
  }
  return {
    number: payload.issue.number,
    ...(payload.comment?.user?.login
      ? { commenter: payload.comment.user.login }
      : {}),
  };
};
