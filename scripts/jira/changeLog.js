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
 * Records every Jira write so the job log and job summary show what changed.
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
 * @typedef {object} Change
 * @property {string} target Ticket key or Jira version name.
 * @property {string} change e.g. "status", "fix versions", "PR link", "version"
 * @property {string} before
 * @property {string} after
 */

/**
 * @param {{ log?: (message: string) => void, dryRun?: boolean }} [options]
 */
export const createChangeLog = ({ log = console.log, dryRun = false } = {}) => {
  /** @type {Change[]} */
  const changes = [];
  /** @type {string[]} */
  const warnings = [];

  return {
    /** @param {Change} change */
    record(change) {
      changes.push(change);
      log(
        `${dryRun ? "[dry-run] " : ""}${change.target}: ${change.change}: ${
          change.before || "–"
        } → ${change.after || "–"}`,
      );
    },
    /** @param {string} warning */
    warn(warning) {
      warnings.push(warning);
      log(`warning: ${warning}`);
    },
    get changes() {
      return [...changes];
    },
    get warnings() {
      return [...warnings];
    },
    /** @returns {string} markdown for $GITHUB_STEP_SUMMARY */
    renderSummary() {
      const escape = (/** @type {string} */ value) =>
        escapeTableCell(value || "–");
      const lines = [`## Jira Sync${dryRun ? " (dry run)" : ""}`, ""];
      if (changes.length === 0) {
        lines.push("No Jira changes.");
      } else {
        lines.push(
          "| Target | Change | Before | After |",
          "| --- | --- | --- | --- |",
          ...changes.map(
            (c) =>
              `| ${escape(c.target)} | ${escape(c.change)} | ${escape(
                c.before,
              )} | ${escape(c.after)} |`,
          ),
        );
      }
      if (warnings.length > 0) {
        lines.push("", "### Warnings", "", ...warnings.map((w) => `- ${w}`));
      }
      return `${lines.join("\n")}\n`;
    },
  };
};

/** @typedef {ReturnType<typeof createChangeLog>} ChangeLog */
