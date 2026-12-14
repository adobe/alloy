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

/** Jira Sync configuration. Terms follow scripts/jira/GLOSSARY.md. */

export const JIRA_BASE_URL = (
  process.env.JIRA_BASE_URL ?? "https://jira.corp.adobe.com"
).replace(/\/$/, "");

/** Host that Jira links must point at. */
export const JIRA_HOST = new URL(JIRA_BASE_URL).host;

export const MAIN_BRANCH = "main";

/** Name of the required check the planner posts on every open PR. */
export const CHECK_NAME = "Ticket check";

/** PR authors that never need a linked ticket. */
export const EXEMPT_AUTHORS = ["dependabot[bot]"];

export const STATUS = Object.freeze({
  IN_PROGRESS: "In Progress",
  REVIEW: "Review",
  VERIFICATION: "Verification",
  CLOSED: "Closed",
});

/**
 * How far along each PDCL status is. Jira Sync only moves tickets forward
 * (ADR 0002): statuses before work starts rank 0, and Blocked ranks with In
 * Progress. Tickets in statuses not listed are never moved.
 * @type {Readonly<Record<string, number>>}
 */
export const STATUS_RANK = Object.freeze({
  New: 0,
  Ready: 0,
  "Needs More Info": 0,
  IceBox: 0,
  "In Progress": 1,
  Blocked: 1,
  Review: 2,
  Verification: 3,
  Closed: 4,
});

/** Resolution set by any transition that asks for one (Verify, Close). */
export const RESOLUTION = "Fixed";

/**
 * Package name → release name. Packages not listed have no release name.
 * @type {Readonly<Record<string, string>>}
 */
export const RELEASE_NAMES = Object.freeze({
  "@adobe/alloy": "Alloy Web SDK",
  "reactor-extension-alloy": "Alloy Web SDK Extension",
  "@adobe/alloy-node": "Alloy Server SDK",
  "@adobe/alloy-core": "Alloy Core",
});

/**
 * Status graph of the default PDCL workflow (Story, Task, Improvement, Epic,
 * Customer Request): status → statuses reachable with one transition. Jira's
 * API only exposes the transitions from a ticket's current status, so the
 * graph is written down here to find multi-step paths.
 */
const PDCL_DEFAULT_WORKFLOW = Object.freeze({
  New: ["In Progress", "Ready", "Needs More Info", "IceBox", "Closed"],
  Ready: ["In Progress", "New", "IceBox", "Closed"],
  "In Progress": ["Review", "Verification", "Blocked", "Ready", "Closed"],
  Review: ["In Progress", "Verification", "Closed"],
  Verification: ["Closed", "In Progress"],
  Blocked: ["In Progress"],
  "Needs More Info": ["New"],
  IceBox: ["New", "Ready"],
  Closed: [],
});

/**
 * Returns a copy of a status graph without one status.
 * @param {Readonly<Record<string, string[]>>} graph
 * @param {string} status
 * @returns {Readonly<Record<string, string[]>>}
 */
const withoutStatus = (graph, status) =>
  Object.freeze(
    Object.fromEntries(
      Object.entries(graph)
        .filter(([from]) => from !== status)
        .map(([from, to]) => [from, to.filter((next) => next !== status)]),
    ),
  );

/** PDCL Bugs use the same workflow without a Review status. */
const PDCL_BUG_WORKFLOW = withoutStatus(PDCL_DEFAULT_WORKFLOW, "Review");

/**
 * Managed projects: Jira projects whose ticket statuses and fix versions Jira
 * Sync changes. Tickets in other projects only get PR links. `workflows` maps
 * issue type → status graph; issue types not listed only get PR links and
 * fix versions.
 * @type {Readonly<Record<string, { workflows: Record<string, Readonly<Record<string, string[]>>> }>>}
 */
export const MANAGED_PROJECTS = Object.freeze({
  PDCL: {
    workflows: {
      Story: PDCL_DEFAULT_WORKFLOW,
      Task: PDCL_DEFAULT_WORKFLOW,
      Improvement: PDCL_DEFAULT_WORKFLOW,
      Epic: PDCL_DEFAULT_WORKFLOW,
      "Customer Request": PDCL_DEFAULT_WORKFLOW,
      Bug: PDCL_BUG_WORKFLOW,
    },
  },
});
