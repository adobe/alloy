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

/* eslint-disable no-await-in-loop -- Jira calls run one at a time on purpose: transitions must happen in order, and it keeps the request rate low. */

/**
 * Validates and applies Jira changes (the jira-changes.json artifact) on the
 * corp-connected runner. Talks to Jira only, never GitHub. Plans come only
 * from workflows that run code from main (ADR 0005); validation still checks
 * every field before anything is written. Applying reads each ticket first
 * and only writes what differs. Every change only accumulates: tickets only
 * move forward (ADR 0002), and fix versions and PR links only grow
 * (ADR 0004). So plans give the same result in any order, and applying one
 * again changes nothing.
 */

import { MANAGED_PROJECTS, RELEASE_NAMES, STATUS } from "./config.js";
import {
  changeFixVersions,
  ensureVersion,
  isManaged,
  moveTicket,
  syncPullRequestLink,
} from "./tickets.js";
import {
  hasReleaseVersionFor,
  isReleaseVersionName,
  nextVersionName,
  releaseNameOfNextVersion,
} from "./versions.js";

/**
 * @typedef {object} TicketChange
 * @property {string} ticket Ticket key, e.g. "PDCL-1234".
 * @property {import("./tickets.js").PullRequestLink[]} [links] PR links to add, or strike through.
 * @property {string} [status] Status to move forward to (managed projects only).
 * @property {string[]} [addFixVersions] Next or release versions to add
 *   (managed projects only). A next version isn't added to a ticket that has
 *   a release version for the same release name.
 * @property {string[]} [removeFixVersions] Next versions to remove when
 *   their release name is released (managed projects only).
 */

/**
 * @typedef {object} ReleaseVersionChange
 * @property {string} releaseVersion Release version to create if needed and release.
 * @property {string} project
 * @property {string} releaseDate YYYY-MM-DD
 */

/** @typedef {TicketChange | ReleaseVersionChange} JiraChange */

const TICKET_KEYS = [
  "ticket",
  "links",
  "status",
  "addFixVersions",
  "removeFixVersions",
];
const VERSION_KEYS = ["releaseVersion", "project", "releaseDate"];
const TICKET_PATTERN = /^[A-Z][A-Z0-9_]*-\d+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** @type {string[]} */
const STATUSES = Object.values(STATUS);
const NEXT_VERSION_NAMES = Object.values(RELEASE_NAMES).map(nextVersionName);

/**
 * @param {string} repository
 * @returns {RegExp} URLs of PRs in the repository
 */
const pullRequestUrlPattern = (repository) =>
  new RegExp(
    `^https://github\\.com/${repository.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}/pull/\\d+$`,
  );

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
const isObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * @param {unknown} value
 * @returns {value is string[]}
 */
const isStringArray = (value) =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

/**
 * Checks every field of a plan.
 * @param {unknown} plan parsed jira-changes.json
 * @param {{ repository: string }} options
 * @returns {JiraChange[]}
 * @throws {Error} listing every problem, when the plan is invalid
 */
export const validateChanges = (plan, { repository }) => {
  if (!Array.isArray(plan)) {
    throw new Error("A Jira change plan must be a JSON array.");
  }
  const prUrl = pullRequestUrlPattern(repository);
  /** @type {string[]} */
  const problems = [];

  plan.forEach((change, index) => {
    /** @param {string} message */
    const problem = (message) => problems.push(`change ${index}: ${message}`);
    if (!isObject(change)) {
      problem("is not an object");
      return;
    }

    if ("releaseVersion" in change) {
      for (const key of Object.keys(change)) {
        if (!VERSION_KEYS.includes(key)) problem(`unknown field "${key}"`);
      }
      if (
        typeof change.releaseVersion !== "string" ||
        !isReleaseVersionName(change.releaseVersion)
      ) {
        problem("releaseVersion must be a release version name");
      }
      if (
        typeof change.project !== "string" ||
        !(change.project in MANAGED_PROJECTS)
      ) {
        problem("project must be a managed project");
      }
      if (
        typeof change.releaseDate !== "string" ||
        !DATE_PATTERN.test(change.releaseDate)
      ) {
        problem("releaseDate must be YYYY-MM-DD");
      }
      return;
    }

    for (const key of Object.keys(change)) {
      if (!TICKET_KEYS.includes(key)) problem(`unknown field "${key}"`);
    }
    if (
      typeof change.ticket !== "string" ||
      !TICKET_PATTERN.test(change.ticket)
    ) {
      problem("ticket must be a ticket key such as PDCL-123");
    }
    if (change.links !== undefined) {
      if (!Array.isArray(change.links)) {
        problem("links must be an array");
      } else {
        for (const link of change.links) {
          if (
            !isObject(link) ||
            Object.keys(link).some(
              (key) => !["url", "resolved"].includes(key),
            ) ||
            typeof link.url !== "string" ||
            !prUrl.test(link.url) ||
            typeof link.resolved !== "boolean"
          ) {
            problem(
              `each link needs a url to a ${repository} PR, and resolved`,
            );
          }
        }
      }
    }
    if (
      change.status !== undefined &&
      (typeof change.status !== "string" || !STATUSES.includes(change.status))
    ) {
      problem(`status must be one of ${STATUSES.join(", ")}`);
    }
    for (const [key, isAllowed] of /** @type {const} */ ([
      [
        "addFixVersions",
        (/** @type {string} */ name) =>
          NEXT_VERSION_NAMES.includes(name) || isReleaseVersionName(name),
      ],
      [
        "removeFixVersions",
        (/** @type {string} */ name) => NEXT_VERSION_NAMES.includes(name),
      ],
    ])) {
      const names = change[key];
      if (names === undefined) continue;
      if (!isStringArray(names)) {
        problem(`${key} must be an array of version names`);
        continue;
      }
      for (const name of names.filter((n) => !isAllowed(n))) {
        problem(`${key} can't contain "${name}"`);
      }
    }
  });

  if (problems.length > 0) {
    throw new Error(
      `The Jira change plan is invalid, so nothing was applied:\n${problems
        .map((p) => `- ${p}`)
        .join("\n")}`,
    );
  }
  return /** @type {JiraChange[]} */ (plan);
};

/**
 * @typedef {import("./tickets.js").TicketContext & { log: (message: string) => void }} ApplyContext
 */

/**
 * @param {TicketChange} change
 * @param {ApplyContext} context
 */
const applyTicketChange = async (change, context) => {
  const { jira, changeLog, log } = context;
  /** @param {string} message */
  const warn = (message) => changeLog.warn(message);
  const key = change.ticket;

  const ticket = await jira.getTicket(key);
  if (!ticket) {
    warn(`${key} doesn't exist, or Jira Sync can't read it.`);
    return;
  }
  if (change.links?.length) {
    const links = await jira.getRemoteLinks(key);
    for (const link of change.links) {
      await syncPullRequestLink(context, ticket, link, links);
    }
  }
  if (!isManaged(ticket)) return;

  // Once a release name is released on a ticket, its next version is gone
  // for good, whichever comes first: the release or a late landing. The
  // version itself is still made, so the project's versions don't depend on
  // the order either.
  const add = [];
  for (const name of change.addFixVersions ?? []) {
    const releaseName = releaseNameOfNextVersion(name);
    if (releaseName && hasReleaseVersionFor(ticket.fixVersions, releaseName)) {
      log(`${key}: skipped ${name}, because ${releaseName} has released it.`);
      await ensureVersion(context, ticket.project, name);
    } else {
      add.push(name);
    }
  }
  await changeFixVersions(context, ticket, {
    add,
    remove: change.removeFixVersions,
  });

  if (change.status) {
    if (ticket.status === STATUS.CLOSED && change.status !== STATUS.CLOSED) {
      warn(
        `${key} is Closed, so Jira Sync didn't move it. Open a new ticket for follow-up work.`,
      );
    }
    await moveTicket(context, ticket, change.status, warn);
  }
  if (change.status === STATUS.CLOSED) {
    for (const name of ticket.fixVersions.filter((n) => n.endsWith(" Next"))) {
      warn(
        `${key} still has ${name}, but that package wasn't in this release. Fix it by hand.`,
      );
    }
  }
};

/**
 * Applies validated changes. The order doesn't change the result.
 * @param {JiraChange[]} changes
 * @param {ApplyContext} context
 */
export const applyChanges = async (changes, context) => {
  for (const change of changes) {
    if ("releaseVersion" in change) {
      await ensureVersion(context, change.project, change.releaseVersion, {
        released: true,
        releaseDate: change.releaseDate,
      });
    } else {
      await applyTicketChange(change, context);
    }
  }
};
