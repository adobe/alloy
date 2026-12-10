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

/**
 * Works out a ticket's status from its PRs (ADR 0002) and finds a path to it
 * through a Jira workflow.
 */

import { STATUS } from "./config.js";

export const PR_STATE = Object.freeze({
  DRAFT: "draft",
  OPEN: "open",
  /** Merged into a branch other than main: not landed, not abandoned. */
  MERGED_ELSEWHERE: "merged elsewhere",
  LANDED: "landed",
  ABANDONED: "abandoned",
});

/**
 * @param {{ state: string, draft?: boolean, merged_at?: string | null, base: { ref: string } }} pr
 * @param {string} mainBranch
 * @returns {string} one of PR_STATE
 */
export const classifyPullRequest = (pr, mainBranch) => {
  if (pr.merged_at) {
    return pr.base.ref === mainBranch
      ? PR_STATE.LANDED
      : PR_STATE.MERGED_ELSEWHERE;
  }
  if (pr.state === "closed") return PR_STATE.ABANDONED;
  return pr.draft ? PR_STATE.DRAFT : PR_STATE.OPEN;
};

/** @type {Record<string, string>} */
const STATUS_FOR_PR_STATE = {
  [PR_STATE.DRAFT]: STATUS.IN_PROGRESS,
  [PR_STATE.OPEN]: STATUS.REVIEW,
  [PR_STATE.MERGED_ELSEWHERE]: STATUS.REVIEW,
  [PR_STATE.LANDED]: STATUS.VERIFICATION,
};

/**
 * Statuses Jira Sync moves tickets to, least advanced first.
 * @type {string[]}
 */
const STATUS_ORDER = [
  STATUS.IN_PROGRESS,
  STATUS.REVIEW,
  STATUS.VERIFICATION,
  STATUS.CLOSED,
];

/**
 * The status a ticket should have, given the states of all its PRs.
 * Abandoned PRs are ignored unless every PR is abandoned; otherwise the least
 * advanced PR decides. Released PRs never get here: releasing a PR closes and
 * locks its tickets.
 * @param {string[]} prStates
 * @returns {string | null} null when the ticket has no PRs
 */
export const deriveTicketStatus = (prStates) => {
  if (prStates.length === 0) return null;
  const live = prStates.filter((state) => state !== PR_STATE.ABANDONED);
  if (live.length === 0) return STATUS.IN_PROGRESS;
  return live
    .map((state) => STATUS_FOR_PR_STATE[state])
    .sort((a, b) => STATUS_ORDER.indexOf(a) - STATUS_ORDER.indexOf(b))[0];
};

/**
 * The status to aim for in a workflow. When the workflow has no such status
 * (PDCL Bugs have no Review), the closest earlier status is used instead.
 * @param {Readonly<Record<string, string[]>>} workflow
 * @param {string} target
 * @returns {string | null}
 */
export const resolveTargetStatus = (workflow, target) => {
  for (let i = STATUS_ORDER.indexOf(target); i >= 0; i -= 1) {
    if (workflow[STATUS_ORDER[i]]) return STATUS_ORDER[i];
  }
  return workflow[target] ? target : null;
};

/**
 * Shortest sequence of statuses from `from` to `to` (excluding `from`).
 * @param {Readonly<Record<string, string[]>>} workflow
 * @param {string} from
 * @param {string} to
 * @returns {string[] | null} [] when already there; null when unreachable
 */
export const findStatusPath = (workflow, from, to) => {
  if (from === to) return [];
  if (!workflow[from]) return null;
  /** @type {Map<string, string | null>} status → previous status */
  const previous = new Map([[from, null]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = /** @type {string} */ (queue.shift());
    for (const next of workflow[current] ?? []) {
      if (previous.has(next)) continue;
      previous.set(next, current);
      if (next === to) {
        const path = [];
        for (let step = next; step !== from; ) {
          path.unshift(step);
          step = /** @type {string} */ (previous.get(step));
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
};
