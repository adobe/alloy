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

/* eslint-disable no-await-in-loop -- Jira and GitHub calls run one at a time on purpose: transitions must happen in order, and it keeps the request rate low. */

/**
 * Syncs one PR: its linked tickets' PR links, statuses, and next versions,
 * the sticky PR comment, and Ticket check.
 */

import {
  CHECK_NAME,
  COMMENT_AUTHOR,
  EXEMPT_AUTHORS,
  MAIN_BRANCH,
} from "./config.js";
import { COMMENT_MARKER, readCommentState, renderComment } from "./comment.js";
import {
  browseUrl,
  parseIssueDescription,
  parsePullRequestDescription,
} from "./links.js";
import { PR_STATE, classifyPullRequest, deriveTicketStatus } from "./status.js";
import {
  changeFixVersions,
  isManaged,
  moveTicket,
  pullRequestNumbersFromLinks,
  removePullRequestLink,
  syncPullRequestLink,
} from "./tickets.js";
import {
  affectedPackages,
  lockReason,
  nextVersionName,
  parseChangesetPackages,
  releaseNamesFor,
} from "./versions.js";

/**
 * @typedef {import("./githubClient.js").GithubClient} GithubClient
 * @typedef {import("./jiraClient.js").Ticket} Ticket
 * @typedef {import("./tickets.js").TicketContext & {
 *   github: GithubClient,
 *   jiraBaseUrl: string,
 *   jiraHost: string,
 *   packages: import("./versions.js").WorkspacePackage[],
 *   log: (message: string) => void,
 * }} SyncContext
 * @typedef {(message: string) => void} Warn
 */

const TRUSTED_ASSOCIATIONS = ["OWNER", "MEMBER", "COLLABORATOR"];

/**
 * A trusted PR comes from a branch in this repository or from a member or
 * collaborator.
 * @param {any} pr
 * @param {string} repository
 * @returns {boolean}
 */
export const isTrustedPullRequest = (pr, repository) =>
  pr.head?.repo?.full_name === repository ||
  TRUSTED_ASSOCIATIONS.includes(pr.author_association);

/**
 * Keys of a PR's linked tickets: named directly, or through a linked issue's
 * description.
 * @param {any} pr
 * @param {SyncContext} context
 * @param {Warn} warn
 * @returns {Promise<string[]>}
 */
export const resolveLinkedTicketKeys = async (pr, context, warn) => {
  const { github, repository, jiraHost, jiraBaseUrl } = context;
  const links = parsePullRequestDescription(pr.body, {
    repository,
    jiraHost,
  });
  const keys = [...links.tickets];
  for (const number of links.issues) {
    const issue = await github.getIssue(number);
    if (!issue) {
      warn(`#${number} doesn't exist, so it links no tickets.`);
      continue;
    }
    if (issue.pull_request) {
      warn(
        `#${number} is a pull request, not an issue, so it links no tickets.`,
      );
      continue;
    }
    const issueKeys = parseIssueDescription(issue.body, { jiraHost });
    if (issueKeys.length === 0) {
      warn(
        `Issue #${number} has no Jira link in its description, so it links no tickets.`,
      );
    }
    keys.push(...issueKeys);
  }
  for (const key of links.mentioned) {
    if (!keys.includes(key)) {
      warn(
        `${key} is mentioned without a closing keyword, so it isn't linked. To link it, write \`Fixes ${browseUrl(key, jiraBaseUrl)}\`.`,
      );
    }
  }
  return [...new Set(keys)];
};

/**
 * Release names affected by a landed PR, from the changesets it added.
 * @param {any} pr
 * @param {SyncContext} context
 * @returns {Promise<string[]>}
 */
const affectedReleaseNames = async (pr, { github, packages }) => {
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
 * Moves a managed ticket to the status worked out from all its PR links.
 * @param {SyncContext} context
 * @param {Ticket} ticket
 * @param {number[]} numbers PRs linked to the ticket
 * @param {Map<number, string>} knownStates
 * @param {Warn} warn
 */
const moveToDerivedStatus = async (
  context,
  ticket,
  numbers,
  knownStates,
  warn,
) => {
  const states = [];
  for (const number of numbers) {
    let state = knownStates.get(number);
    if (!state) {
      const pr = await context.github.getPullOrNull(number);
      if (!pr) continue;
      state = classifyPullRequest(pr, MAIN_BRANCH);
    }
    states.push(state);
  }
  const target = deriveTicketStatus(states);
  if (target) await moveTicket(context, ticket, target, warn);
};

/**
 * @param {GithubClient} github
 * @param {number} number
 */
const findSyncComment = async (github, number) => {
  const comments = await github.listIssueComments(number);
  return (
    comments.find(
      (comment) =>
        comment.user?.login === COMMENT_AUTHOR &&
        comment.body?.includes(COMMENT_MARKER),
    ) ?? null
  );
};

const LINK_HELP =
  "Link a ticket in the PR description with a closing keyword and a Jira link, for example `Fixes https://jira.corp.adobe.com/browse/PDCL-12345`, or close a GitHub issue whose description links the ticket (`Fixes #123`). PRs from forks need a member to add the ticket.";

/**
 * @param {any} pr
 * @param {SyncContext} context
 * @returns {Promise<{ usable: string[], linked: string[] }>}
 */
const syncLinkedTickets = async (pr, context) => {
  const { github, jira, changeLog, repository, jiraBaseUrl } = context;
  /** @type {string[]} */
  const warnings = [];
  /** @type {Warn} */
  const warn = (message) => {
    if (warnings.includes(message)) return;
    warnings.push(message);
    changeLog.warn(`${repository}#${pr.number}: ${message}`);
  };

  const prState = classifyPullRequest(pr, MAIN_BRANCH);
  const trusted =
    prState === PR_STATE.LANDED || isTrustedPullRequest(pr, repository);
  const linkedKeys = await resolveLinkedTicketKeys(pr, context, warn);

  const comment = await findSyncComment(github, pr.number);
  const previouslyLinked = readCommentState(comment?.body).linked;

  /** @type {Ticket[]} */
  const tickets = [];
  for (const key of linkedKeys) {
    const ticket = await jira.getTicket(key);
    if (ticket) {
      tickets.push(ticket);
    } else {
      warn(`${key} doesn't exist, or Jira Sync can't read it.`);
    }
  }
  const usable = tickets.filter((ticket) => !lockReason(ticket));
  for (const ticket of tickets) {
    const reason = lockReason(ticket);
    if (reason) {
      warn(
        `${ticket.key} is locked because ${reason}, so Jira Sync won't change it. Open a new ticket for follow-up work.`,
      );
    }
  }

  /** @type {string[]} */
  const notes = [];
  let linkedState = previouslyLinked;
  if (trusted) {
    const knownStates = new Map([[pr.number, prState]]);
    /** @type {string[] | undefined} */
    let releaseNames;
    for (const ticket of usable) {
      const links = await jira.getRemoteLinks(ticket.key);
      await syncPullRequestLink(context, ticket, pr, {
        resolved: prState === PR_STATE.ABANDONED,
        links,
      });
      if (!isManaged(ticket)) continue;
      if (prState === PR_STATE.LANDED) {
        releaseNames ??= await affectedReleaseNames(pr, context);
        await changeFixVersions(context, ticket, {
          add: releaseNames.map(nextVersionName),
        });
      }
      const numbers = pullRequestNumbersFromLinks(links, repository);
      if (!numbers.includes(pr.number)) numbers.push(pr.number);
      await moveToDerivedStatus(context, ticket, numbers, knownStates, warn);
    }

    for (const key of previouslyLinked.filter((k) => !linkedKeys.includes(k))) {
      const ticket = await jira.getTicket(key);
      if (!ticket || lockReason(ticket)) continue;
      const links = await jira.getRemoteLinks(key);
      await removePullRequestLink(context, ticket, pr, links);
      if (!isManaged(ticket)) continue;
      const numbers = pullRequestNumbersFromLinks(links, repository).filter(
        (n) => n !== pr.number,
      );
      await moveToDerivedStatus(context, ticket, numbers, knownStates, warn);
    }

    linkedState = [
      ...new Set([
        ...usable.map((ticket) => ticket.key),
        ...previouslyLinked.filter((key) => linkedKeys.includes(key)),
      ]),
    ];
  } else if (linkedKeys.length > 0) {
    notes.push(
      "This PR comes from a fork, so Jira Sync will update these tickets when it lands.",
    );
  }

  if (linkedKeys.length > 0 || warnings.length > 0 || comment) {
    const body = renderComment({
      tickets: tickets.map((ticket) => ({
        key: ticket.key,
        url: browseUrl(ticket.key, jiraBaseUrl),
        status: ticket.status,
        fixVersions: ticket.fixVersions,
      })),
      warnings,
      notes,
      state: { linked: linkedState },
    });
    if (!comment) {
      await github.createComment(pr.number, body);
    } else if (comment.body !== body) {
      await github.updateComment(comment.id, body);
    }
  }

  return { usable: usable.map((ticket) => ticket.key), linked: linkedKeys };
};

/**
 * @param {number} number
 * @param {SyncContext} context
 * @returns {Promise<{ conclusion: string, title: string } | null>} the check posted, if any
 */
export const syncPullRequest = async (number, context) => {
  const { github, log } = context;
  const pr = await github.getPull(number);
  const isOpen = pr.state === "open";

  /**
   * @param {string} conclusion
   * @param {string} title
   * @param {string} summary
   */
  const postCheck = async (conclusion, title, summary) => {
    if (!isOpen) return null;
    log(`#${number}: ${CHECK_NAME}: ${conclusion} (${title})`);
    await github.createCheckRun({
      name: CHECK_NAME,
      headSha: pr.head.sha,
      conclusion,
      title,
      summary,
    });
    return { conclusion, title };
  };

  if (EXEMPT_AUTHORS.includes(pr.user?.login)) {
    return postCheck(
      "skipped",
      "No ticket needed",
      `PRs by ${pr.user.login} don't need a linked ticket.`,
    );
  }

  try {
    // Warnings live in the PR comment only; they never affect the check.
    const { usable, linked } = await syncLinkedTickets(pr, context);
    if (usable.length > 0) {
      return await postCheck(
        "success",
        `Linked to ${usable.join(", ")}`,
        "See the Jira Sync comment on the PR for ticket details.",
      );
    }
    return await postCheck(
      "failure",
      "No linked ticket that Jira Sync can update",
      [
        linked.length > 0
          ? `Every linked ticket (${linked.join(", ")}) is missing or locked. See the Jira Sync comment on the PR.`
          : "This PR has no linked ticket.",
        "",
        "Every PR needs at least one linked ticket that exists and isn't locked (released or Closed).",
        LINK_HELP,
      ].join("\n"),
    );
  } catch (error) {
    await postCheck(
      "failure",
      "Jira Sync failed",
      `${/** @type {Error} */ (error).message}\n\nAn admin can override this check if Jira is down.`,
    );
    throw error;
  }
};
