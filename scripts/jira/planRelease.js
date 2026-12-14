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
 * Plans the Jira changes for a stable release: every ticket a released PR
 * links gets its release versions and is closed (which locks it), every
 * ticket it mentions gets a struck-through PR link, and the release versions
 * are released. Only text by people with write access counts
 * (references.js). Reads git and GitHub only, never Jira, so it runs in
 * "Version and Publish".
 */

import {
  MAIN_BRANCH,
  MANAGED_PROJECTS,
  RELEASE_NAMES,
  STATUS,
} from "./config.js";
import { affectedReleaseNames } from "./planPullRequest.js";
import { collectTicketReferences } from "./references.js";
import { nextVersionName, releaseVersionName } from "./versions.js";

/**
 * @typedef {import("./githubClient.js").GithubClient} GithubClient
 * @typedef {import("./git.js").Git} Git
 * @typedef {import("./git.js").Commit} Commit
 * @typedef {import("./applyChanges.js").JiraChange} JiraChange
 * @typedef {{
 *   github: GithubClient,
 *   canWrite: import("./references.js").CanWrite,
 *   packages: import("./versions.js").WorkspacePackage[],
 *   repository: string,
 *   jiraHost: string,
 *   log: (message: string) => void,
 * }} ReleaseContext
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
 * @param {GithubClient} github
 * @returns {Promise<any[]>}
 */
const landedPullRequests = async (commits, github) => {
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
 * @param {string} releaseCommit SHA of a commit with stable tags
 * @param {ReleaseContext} context
 * @param {Git} git
 * @returns {Promise<JiraChange[]>}
 */
export const planReleaseCommit = async (releaseCommit, context, git) => {
  const { github, log } = context;
  const tags = git.stableTagsAt(releaseCommit);
  const releases = tags
    .filter((tag) => tag.name in RELEASE_NAMES)
    .map((tag) => ({
      releaseName: RELEASE_NAMES[tag.name],
      versionName: releaseVersionName(RELEASE_NAMES[tag.name], tag.version),
    }));
  if (releases.length === 0) {
    log(
      `${releaseCommit}: no stable release of a package with a release name.`,
    );
    return [];
  }
  log(
    `Stable release at ${releaseCommit}: ${releases
      .map(({ versionName }) => versionName)
      .join(", ")}`,
  );

  const previous = git.previousStableReleaseCommit(releaseCommit);
  if (!previous) {
    log(`No stable release before ${releaseCommit}, so no tickets are closed.`);
  }
  const commits = previous ? git.commitsBetween(previous, releaseCommit) : [];
  const prs = await landedPullRequests(commits, github);
  log(
    `Released PRs since ${previous ?? "(none)"}: ${
      prs.map((pr) => `#${pr.number}`).join(", ") || "none"
    }`,
  );

  /** @type {Map<string, { links: import("./tickets.js").PullRequestLink[], linked: boolean, releaseNames: Set<string> }>} */
  const byTicket = new Map();
  for (const pr of prs) {
    const { linked, mentioned } = await collectTicketReferences(pr, context);
    if (linked.length === 0 && mentioned.length === 0) continue;
    const affected =
      linked.length > 0 ? await affectedReleaseNames(pr, context) : [];
    for (const key of [...linked, ...mentioned]) {
      const entry = byTicket.get(key) ?? {
        links: [],
        linked: false,
        releaseNames: new Set(),
      };
      entry.links.push({ url: pr.html_url, resolved: true });
      if (linked.includes(key)) {
        entry.linked = true;
        for (const name of affected) entry.releaseNames.add(name);
      }
      byTicket.set(key, entry);
    }
  }

  /** @type {JiraChange[]} */
  const changes = [];
  for (const [ticket, { links, linked, releaseNames }] of byTicket) {
    if (!linked) {
      changes.push({ ticket, links });
      continue;
    }
    const released = releases.filter(({ releaseName }) =>
      releaseNames.has(releaseName),
    );
    changes.push({
      ticket,
      links,
      ...(released.length > 0
        ? {
            addFixVersions: released.map(({ versionName }) => versionName),
            removeFixVersions: released.map(({ releaseName }) =>
              nextVersionName(releaseName),
            ),
          }
        : {}),
      status: STATUS.CLOSED,
    });
  }
  // Released last, after tickets have moved to them. The release commit's
  // date, unlike today's, is the same however often the release is planned.
  const releaseDate = git.commitDate(releaseCommit);
  for (const project of Object.keys(MANAGED_PROJECTS)) {
    for (const { versionName } of releases) {
      changes.push({ releaseVersion: versionName, project, releaseDate });
    }
  }
  return changes;
};

/**
 * Plans every stable release created since a commit: after "Version and
 * Publish" versions and tags a push to main, the release commit (if any)
 * sits on top of the commit that triggered it.
 * @param {string} sha
 * @param {ReleaseContext} context
 * @param {Git} git
 * @returns {Promise<JiraChange[]>}
 */
export const planReleasesSince = async (sha, context, git) => {
  const releaseCommits = git.stableReleaseCommitsSince(sha);
  if (releaseCommits.length === 0) {
    context.log(`No stable release since ${sha}; nothing to do.`);
  }
  const changes = [];
  for (const releaseCommit of releaseCommits) {
    changes.push(...(await planReleaseCommit(releaseCommit, context, git)));
  }
  return changes;
};
