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
 * Syncs a stable release: creates and releases its release versions, and
 * closes and locks every ticket linked from a released PR.
 */

import {
  MAIN_BRANCH,
  MANAGED_PROJECTS,
  RELEASE_NAMES,
  STATUS,
} from "./config.js";
import { resolveLinkedTicketKeys } from "./syncPullRequest.js";
import {
  changeFixVersions,
  ensureVersion,
  isManaged,
  moveTicket,
  syncPullRequestLink,
} from "./tickets.js";
import { lockReason, nextVersionName, releaseVersionName } from "./versions.js";

/**
 * @typedef {import("./syncPullRequest.js").SyncContext} SyncContext
 * @typedef {import("./git.js").Git} Git
 * @typedef {import("./git.js").Commit} Commit
 */

/**
 * @param {string} subject
 * @returns {number | null}
 */
export const pullRequestNumberFromSubject = (subject) => {
  const match =
    subject.match(/\(#(\d+)\)\s*$/) ??
    subject.match(/^Merge pull request #(\d+)/);
  return match ? Number(match[1]) : null;
};

/**
 * PRs that landed with the given commits.
 * @param {Commit[]} commits
 * @param {SyncContext} context
 * @returns {Promise<any[]>}
 */
const landedPullRequests = async (commits, { github }) => {
  const prs = [];
  for (const { sha, subject } of commits) {
    const number = pullRequestNumberFromSubject(subject);
    const candidates = number
      ? [await github.getPullOrNull(number)]
      : ((await github.listPullsForCommit(sha)) ?? []);
    const pr = candidates.find(
      (/** @type {any} */ candidate) =>
        candidate?.merged_at &&
        candidate.base?.ref === MAIN_BRANCH &&
        candidate.merge_commit_sha === sha,
    );
    if (pr) prs.push(pr);
  }
  return prs;
};

/**
 * @returns {string} today's date (UTC) as YYYY-MM-DD
 */
const today = () => new Date().toISOString().slice(0, 10);

/**
 * @param {string} releaseCommit SHA of a commit with stable tags
 * @param {SyncContext} context
 * @param {Git} git
 */
export const syncReleaseCommit = async (releaseCommit, context, git) => {
  const { jira, changeLog, log, repository } = context;
  const tags = git.stableTagsAt(releaseCommit);
  if (tags.length === 0) {
    log(`${releaseCommit}: no stable release tags; nothing to do.`);
    return;
  }
  log(
    `Stable release at ${releaseCommit}: ${tags
      .map((tag) => `${tag.name}@${tag.version}`)
      .join(", ")}`,
  );
  const releases = tags
    .filter((tag) => tag.name in RELEASE_NAMES)
    .map((tag) => ({
      releaseName: RELEASE_NAMES[tag.name],
      versionName: releaseVersionName(RELEASE_NAMES[tag.name], tag.version),
    }));
  const releaseDate = today();
  const projects = Object.keys(MANAGED_PROJECTS);

  // Create release versions first (unreleased) so tickets can move to them;
  // mark them released last, after every ticket has been handled.
  for (const project of projects) {
    for (const { versionName } of releases) {
      await ensureVersion(context, project, versionName);
    }
  }

  const previous = git.previousStableReleaseCommit(releaseCommit);
  if (!previous) {
    changeLog.warn(
      `No stable release before ${releaseCommit}, so no tickets were closed.`,
    );
  }
  const commits = previous ? git.commitsBetween(previous, releaseCommit) : [];
  const prs = await landedPullRequests(commits, context);
  log(
    `Released PRs since ${previous ?? "(none)"}: ${
      prs.map((pr) => `#${pr.number}`).join(", ") || "none"
    }`,
  );

  /** @type {Map<string, any[]>} ticket key → released PRs linking it */
  const prsByTicket = new Map();
  for (const pr of prs) {
    const warn = (/** @type {string} */ message) =>
      changeLog.warn(`${repository}#${pr.number}: ${message}`);
    for (const key of await resolveLinkedTicketKeys(pr, context, warn)) {
      prsByTicket.set(key, [...(prsByTicket.get(key) ?? []), pr]);
    }
  }

  for (const [key, ticketPrs] of prsByTicket) {
    const warn = (/** @type {string} */ message) => changeLog.warn(message);
    const ticket = await jira.getTicket(key);
    if (!ticket) {
      warn(`${key} doesn't exist, or Jira Sync can't read it.`);
      continue;
    }
    const reason = lockReason(ticket);
    if (reason) {
      log(`${key}: locked because ${reason}; skipped.`);
      continue;
    }
    const links = await jira.getRemoteLinks(key);
    for (const pr of ticketPrs) {
      await syncPullRequestLink(context, ticket, pr, { resolved: true, links });
    }
    if (!isManaged(ticket)) continue;

    const replaced = releases.filter(({ releaseName }) =>
      ticket.fixVersions.includes(nextVersionName(releaseName)),
    );
    await changeFixVersions(context, ticket, {
      add: replaced.map(({ versionName }) => versionName),
      remove: replaced.map(({ releaseName }) => nextVersionName(releaseName)),
    });
    for (const name of ticket.fixVersions.filter((n) => n.endsWith(" Next"))) {
      warn(
        `${key} still has ${name}, but that package wasn't in this release. Fix it by hand.`,
      );
    }
    await moveTicket(context, ticket, STATUS.CLOSED, warn);
  }

  for (const project of projects) {
    for (const { versionName } of releases) {
      await ensureVersion(context, project, versionName, {
        released: true,
        releaseDate,
      });
    }
  }
};

/**
 * Syncs every stable release created since a commit: after "Version and
 * Publish" finishes for a push to main, the release commit (if any) sits
 * on top of the commit that triggered it.
 * @param {string} sha
 * @param {SyncContext} context
 * @param {Git} git
 */
export const syncReleasesSince = async (sha, context, git) => {
  const releaseCommits = git.stableReleaseCommitsSince(sha);
  if (releaseCommits.length === 0) {
    context.log(`No stable release since ${sha}; nothing to do.`);
  }
  for (const releaseCommit of releaseCommits) {
    await syncReleaseCommit(releaseCommit, context, git);
  }
};
