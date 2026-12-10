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
 * Jira-side ticket operations shared by PR and release syncing. Each one
 * reads before it writes, writes only when something changes, records the
 * change, and updates the in-memory ticket.
 */

import { MANAGED_PROJECTS, RESOLUTION } from "./config.js";
import { findStatusPath, resolveTargetStatus } from "./status.js";

/**
 * @typedef {import("./jiraClient.js").JiraClient} JiraClient
 * @typedef {import("./jiraClient.js").Ticket} Ticket
 * @typedef {import("./changeLog.js").ChangeLog} ChangeLog
 * @typedef {{ jira: JiraClient, changeLog: ChangeLog, repository: string }} TicketContext
 * @typedef {(message: string) => void} Warn
 */

/**
 * @param {Ticket} ticket
 * @returns {boolean}
 */
export const isManaged = (ticket) => ticket.project in MANAGED_PROJECTS;

/**
 * Numbers of the PRs in `repository` that a ticket's remote links point at.
 * @param {Array<{ object?: { url?: string } }>} links
 * @param {string} repository
 * @returns {number[]}
 */
export const pullRequestNumbersFromLinks = (links, repository) => {
  const pattern = new RegExp(
    `^https://github\\.com/${repository.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}/pull/(\\d+)(?:[/?#]|$)`,
    "i",
  );
  return [
    ...new Set(
      links
        .map((link) => link.object?.url?.match(pattern)?.[1])
        .filter((n) => n !== undefined)
        .map(Number),
    ),
  ];
};

/**
 * Adds or updates the PR link on a ticket. The link is struck through
 * (resolved) once the PR is released or abandoned.
 * @param {TicketContext} context
 * @param {Ticket} ticket
 * @param {{ number: number, title: string, html_url: string }} pr
 * @param {{ resolved: boolean, links: Array<{ globalId?: string, object?: { url?: string, title?: string, status?: { resolved?: boolean } } }> }} options
 */
export const syncPullRequestLink = async (
  { jira, changeLog, repository },
  ticket,
  pr,
  { resolved, links },
) => {
  const title = `${repository}#${pr.number}: ${pr.title}`;
  const existing = links.find((link) => link.globalId === pr.html_url);
  if (
    existing &&
    existing.object?.title === title &&
    Boolean(existing.object?.status?.resolved) === resolved
  ) {
    return;
  }
  await jira.upsertRemoteLink(ticket.key, {
    globalId: pr.html_url,
    relationship: "pull request",
    object: {
      url: pr.html_url,
      title,
      icon: { url16x16: "https://github.com/favicon.ico", title: "GitHub" },
      status: { resolved },
    },
  });
  changeLog.record({
    target: ticket.key,
    change: "PR link",
    before: existing ? `${existing.object?.title ?? ""}` : "",
    after: `${title}${resolved ? " (resolved)" : ""}`,
  });
};

/**
 * Removes this repository's link to a PR from a ticket.
 * @param {TicketContext} context
 * @param {Ticket} ticket
 * @param {{ number: number, html_url: string }} pr
 * @param {Array<{ globalId?: string }>} links
 */
export const removePullRequestLink = async (
  { jira, changeLog, repository },
  ticket,
  pr,
  links,
) => {
  if (!links.some((link) => link.globalId === pr.html_url)) return;
  await jira.deleteRemoteLink(ticket.key, pr.html_url);
  changeLog.record({
    target: ticket.key,
    change: "PR link",
    before: `${repository}#${pr.number}`,
    after: "",
  });
};

/**
 * Makes sure a version exists in a project, optionally marking it released.
 * @param {TicketContext} context
 * @param {string} project
 * @param {string} name
 * @param {{ released?: boolean, releaseDate?: string }} [options]
 */
export const ensureVersion = async (
  { jira, changeLog },
  project,
  name,
  { released = false, releaseDate } = {},
) => {
  const versions = await jira.getVersions(project);
  const existing = versions.find((version) => version.name === name);
  if (!existing) {
    const created = await jira.createVersion(project, name, {
      released,
      releaseDate,
    });
    changeLog.record({
      target: `${project} version ${name}`,
      change: "version",
      before: "",
      after: released ? `created, released ${releaseDate}` : "created",
    });
    return created;
  }
  if (released && !existing.released) {
    await jira.updateVersion(existing, { released: true, releaseDate });
    changeLog.record({
      target: `${project} version ${name}`,
      change: "version",
      before: "unreleased",
      after: `released ${releaseDate}`,
    });
  }
  return existing;
};

/**
 * Adds and removes fix versions, creating added versions when needed.
 * @param {TicketContext} context
 * @param {Ticket} ticket
 * @param {{ add?: string[], remove?: string[] }} changes
 */
export const changeFixVersions = async (
  context,
  ticket,
  { add = [], remove = [] },
) => {
  const toAdd = add.filter((name) => !ticket.fixVersions.includes(name));
  const toRemove = remove.filter((name) => ticket.fixVersions.includes(name));
  if (toAdd.length === 0 && toRemove.length === 0) return;
  for (const name of toAdd) {
    await ensureVersion(context, ticket.project, name);
  }
  await context.jira.updateFixVersions(ticket.key, {
    add: toAdd,
    remove: toRemove,
  });
  const before = ticket.fixVersions.join(", ");
  ticket.fixVersions = [
    ...ticket.fixVersions.filter((name) => !toRemove.includes(name)),
    ...toAdd,
  ];
  context.changeLog.record({
    target: ticket.key,
    change: "fix versions",
    before,
    after: ticket.fixVersions.join(", "),
  });
};

/**
 * Moves a ticket in a managed project to a status by the shortest path
 * through its workflow. Transitions that ask for a resolution get Fixed.
 * @param {TicketContext} context
 * @param {Ticket} ticket
 * @param {string} wanted
 * @param {Warn} warn
 */
export const moveTicket = async (context, ticket, wanted, warn) => {
  const project = MANAGED_PROJECTS[ticket.project];
  if (!project) return;
  const workflow = project.workflows[ticket.issueType];
  if (!workflow) {
    warn(
      `${ticket.key} is a ${ticket.issueType} ticket. Jira Sync doesn't change the status of ${ticket.issueType} tickets.`,
    );
    return;
  }
  const target = resolveTargetStatus(workflow, wanted);
  if (!target || ticket.status === target) return;
  const path = findStatusPath(workflow, ticket.status, target);
  if (!path) {
    warn(
      `${ticket.key} can't move from ${ticket.status} to ${target}. Move it by hand.`,
    );
    return;
  }
  for (const [index, next] of path.entries()) {
    if (context.jira.dryRun && index > 0) {
      // The dry run didn't make the previous transition, so Jira can't show
      // the transitions from the status it would have reached.
      context.changeLog.record({
        target: ticket.key,
        change: "status",
        before: ticket.status,
        after: next,
      });
      ticket.status = next;
      continue;
    }
    const transitions = await context.jira.getTransitions(ticket.key);
    const transition = transitions.find((t) => t.to?.name === next);
    if (!transition) {
      warn(
        `${ticket.key} has no transition from ${ticket.status} to ${next}. Move it to ${target} by hand.`,
      );
      return;
    }
    const fields =
      transition.fields && "resolution" in transition.fields
        ? { resolution: { name: RESOLUTION } }
        : undefined;
    await context.jira.transition(ticket.key, transition.id, fields);
    context.changeLog.record({
      target: ticket.key,
      change: "status",
      before: ticket.status,
      after: fields ? `${next} (${RESOLUTION})` : next,
    });
    ticket.status = next;
  }
};
