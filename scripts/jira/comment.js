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
 * The sticky PR comment. The repo is public, so it shows only ticket keys,
 * statuses, fix versions, warnings, and notes, never ticket summaries.
 *
 * It also stores which tickets have a PR link to this PR, so that a ticket
 * removed from the description can have its PR link removed (ADR 0002).
 */

export const COMMENT_MARKER = "<!-- jira-sync -->";
const STATE_PATTERN = /<!-- jira-sync-state (\{.*?\}) -->/;

/**
 * @typedef {object} CommentTicket
 * @property {string} key
 * @property {string} url
 * @property {string} status
 * @property {string[]} fixVersions
 */

/**
 * @typedef {object} CommentState
 * @property {string[]} linked Tickets with a PR link to this PR.
 */

/**
 * Escapes text for a markdown table cell: backslashes first, then pipes, and
 * line breaks become spaces.
 * @param {string} value
 * @returns {string}
 */
export const escapeTableCell = (value) =>
  value.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");

/**
 * @param {{ tickets: CommentTicket[], warnings: string[], notes: string[], state: CommentState }} content
 * @returns {string}
 */
export const renderComment = ({ tickets, warnings, notes, state }) => {
  const lines = [COMMENT_MARKER, "### Jira tickets", ""];
  if (tickets.length === 0) {
    lines.push("This PR has no linked tickets.");
  } else {
    lines.push("| Ticket | Status | Fix versions |", "| --- | --- | --- |");
    for (const ticket of tickets) {
      lines.push(
        `| [${ticket.key}](${ticket.url}) | ${escapeTableCell(ticket.status)} | ${
          escapeTableCell(ticket.fixVersions.join(", ")) || "–"
        } |`,
      );
    }
  }
  if (notes.length > 0) {
    lines.push("", ...notes);
  }
  if (warnings.length > 0) {
    lines.push("", "**Warnings**", "", ...warnings.map((w) => `- ${w}`));
  }
  lines.push(
    "",
    "<sub>Updated by Jira Sync. See scripts/jira/README.md.</sub>",
    `<!-- jira-sync-state ${JSON.stringify(state)} -->`,
  );
  return lines.join("\n");
};

/**
 * @param {string | null | undefined} body
 * @returns {CommentState}
 */
export const readCommentState = (body) => {
  const match = (body ?? "").match(STATE_PATTERN);
  if (!match) return { linked: [] };
  try {
    const parsed = JSON.parse(match[1]);
    const linked = Array.isArray(parsed.linked)
      ? parsed.linked.filter(
          (/** @type {unknown} */ key) =>
            typeof key === "string" && /^[A-Z][A-Z0-9_]*-\d+$/.test(key),
        )
      : [];
    return { linked };
  } catch {
    return { linked: [] };
  }
};
