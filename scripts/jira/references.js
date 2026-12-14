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
 * Which Jira tickets a PR links and mentions (ADR 0005). Only text written by
 * someone with write access to the repository counts: the PR description
 * when its author has write access, and comments by users with write access.
 * Anyone else's text, such as the description of a fork PR by an outside
 * contributor, never changes Jira.
 */

import { parseTicketLinks } from "./links.js";

/**
 * @typedef {import("./githubClient.js").GithubClient} GithubClient
 * @typedef {(username: string) => Promise<boolean>} CanWrite
 */

const WRITE_PERMISSIONS = ["admin", "write"];

/**
 * Checks users' write access to the repository, once per user. A failed
 * lookup counts as no write access, with a warning.
 * @param {Pick<GithubClient, "getPermission">} github
 * @param {(message: string) => void} warn
 * @returns {CanWrite}
 */
export const createWriteAccessCheck = (github, warn) => {
  /** @type {Map<string, Promise<boolean>>} */
  const cache = new Map();
  return (username) => {
    if (!cache.has(username)) {
      cache.set(
        username,
        github.getPermission(username).then(
          (permission) => WRITE_PERMISSIONS.includes(permission),
          (/** @type {Error} */ error) => {
            warn(
              `Couldn't check whether ${username} has write access, so their text was ignored: ${error.message}`,
            );
            return false;
          },
        ),
      );
    }
    return /** @type {Promise<boolean>} */ (cache.get(username));
  };
};

/**
 * @typedef {object} TicketReferences
 * @property {string[]} linked Linked tickets (after a closing keyword).
 * @property {string[]} mentioned Mentioned tickets (Jira links without one), minus linked ones.
 * @property {boolean} descriptionTrusted Whether the description counted.
 * @property {string[]} ignoredLinked Tickets the description links that didn't count, because its author lacks write access.
 */

/**
 * @param {{ number: number, body?: string | null, user?: { login?: string } | null, head?: { repo?: { full_name?: string } | null } }} pr
 * @param {{ github: Pick<GithubClient, "listIssueComments">, canWrite: CanWrite, repository: string, jiraHost: string }} context
 * @returns {Promise<TicketReferences>}
 */
export const collectTicketReferences = async (
  pr,
  { github, canWrite, repository, jiraHost },
) => {
  const description = parseTicketLinks(pr.body, { jiraHost });
  // Pushing a branch to this repository takes write access.
  const descriptionTrusted =
    pr.head?.repo?.full_name === repository ||
    Boolean(pr.user?.login && (await canWrite(pr.user.login)));

  /** @type {import("./links.js").TicketLinks[]} */
  const trusted = descriptionTrusted ? [description] : [];
  for (const comment of await github.listIssueComments(pr.number)) {
    const links = parseTicketLinks(comment.body, { jiraHost });
    if (links.tickets.length === 0 && links.mentioned.length === 0) continue;
    if (comment.user?.type === "Bot" || !comment.user?.login) continue;
    if (await canWrite(comment.user.login)) trusted.push(links);
  }

  const linked = [...new Set(trusted.flatMap((links) => links.tickets))];
  const mentioned = [
    ...new Set(trusted.flatMap((links) => links.mentioned)),
  ].filter((key) => !linked.includes(key));
  return {
    linked,
    mentioned,
    descriptionTrusted,
    ignoredLinked: descriptionTrusted
      ? []
      : description.tickets.filter((key) => !linked.includes(key)),
  };
};
