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
 * Parses PR descriptions and comments for linked tickets and mentioned
 * tickets. Mirrors GitHub's closing-keyword rules
 * (https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/using-keywords-in-issues-and-pull-requests),
 * with a Jira link in place of an issue reference.
 */

/** @param {string} value */
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

const KEYWORD = String.raw`(?<![\w-])(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)`;
// "Fixes https://…", "Fixes: https://…", "Fixes : https://…"
const SEPARATOR = String.raw`(?:\s*:\s*|\s+)`;

/**
 * @param {string} jiraHost
 * @returns {string} pattern capturing the ticket key; the rest of the URL
 *   (query string, fragment) is consumed but not captured
 */
const jiraUrlPattern = (jiraHost) =>
  String.raw`https?:\/\/${escapeRegExp(jiraHost)}\/browse\/([A-Za-z][A-Za-z0-9_]*-\d+)(?![\w-])[^\s)>\]]*`;

/**
 * Removes the parts of a description or comment that aren't the author's own
 * text: HTML comments (the PR template's instructions), fenced code blocks,
 * inline code, and quoted lines (a reply quoting someone else doesn't make
 * their links the replier's).
 * @param {string} text
 * @returns {string}
 */
export const stripNonText = (text) =>
  text
    .replace(/<!--[\s\S]*?(?:-->|$)/g, " ")
    .replace(/(^|\n)(```|~~~)[\s\S]*?(\n\2|$)/g, "$1 ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/^ {0,3}>.*$/gm, " ");

/**
 * @template T
 * @param {T[]} values
 * @returns {T[]}
 */
const unique = (values) => [...new Set(values)];

/**
 * @typedef {object} TicketLinks
 * @property {string[]} tickets Keys of linked tickets: Jira links after a closing keyword.
 * @property {string[]} mentioned Keys of mentioned tickets: Jira links without one.
 */

/**
 * @param {string | null | undefined} body a PR description or comment
 * @param {{ jiraHost: string }} options
 * @returns {TicketLinks}
 */
export const parseTicketLinks = (body, { jiraHost }) => {
  const text = stripNonText(body ?? "");
  const url = jiraUrlPattern(jiraHost);

  const linkedTicket = new RegExp(
    String.raw`${KEYWORD}${SEPARATOR}(?:\[[^\]\n]*\]\(\s*<?${url}>?\s*\)|<?${url})`,
    "gi",
  );
  const tickets = unique(
    [...text.matchAll(linkedTicket)].map((match) =>
      (match[1] ?? match[2]).toUpperCase(),
    ),
  );

  const anyJiraLink = new RegExp(url, "gi");
  const mentioned = unique(
    [...text.matchAll(anyJiraLink)].map((match) => match[1].toUpperCase()),
  ).filter((key) => !tickets.includes(key));

  return { tickets, mentioned };
};

/**
 * @param {string} key e.g. "PDCL-123"
 * @returns {string} e.g. "PDCL"
 */
export const projectOf = (key) => key.slice(0, key.lastIndexOf("-"));

/**
 * @param {string} key
 * @param {string} jiraBaseUrl
 * @returns {string}
 */
export const browseUrl = (key, jiraBaseUrl) => `${jiraBaseUrl}/browse/${key}`;
