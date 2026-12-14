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
 * Jira-side ticket operations used to apply Jira changes. Each one reads
 * before it writes, writes only when something changes, records the change,
 * and updates the in-memory ticket. Each one only accumulates (ADR 0004), so
 * changes give the same result in any order, and again when repeated.
 */

import { MANAGED_PROJECTS, RESOLUTION } from "./config.js";
import {
  findStatusPath,
  isForwardMove,
  resolveTargetStatus,
} from "./status.js";

/**
 * @typedef {import("./jiraClient.js").JiraClient} JiraClient
 * @typedef {import("./jiraClient.js").Ticket} Ticket
 * @typedef {import("./changeLog.js").ChangeLog} ChangeLog
 * @typedef {{ jira: JiraClient, changeLog: ChangeLog }} TicketContext
 * @typedef {(message: string) => void} Warn
 */

/**
 * @param {Ticket} ticket
 * @returns {boolean}
 */
export const isManaged = (ticket) => ticket.project in MANAGED_PROJECTS;

/**
 * @typedef {{ url: string, resolved: boolean }} PullRequestLink
 * @typedef {Array<{ globalId?: string, object?: { url?: string, title?: string, status?: { resolved?: boolean } } }>} RemoteLinks
 */

/**
 * The title of the link to a PR, from its URL alone, so every plan gives the
 * same title: "adobe/alloy#1660" for https://github.com/adobe/alloy/pull/1660.
 * @param {string} url
 * @returns {string}
 */
export const pullRequestLinkTitle = (url) => {
  const match = url.match(
    /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)$/,
  );
  return match ? `${match[1]}#${match[2]}` : url;
};

/**
 * Adds a PR link to a ticket, or strikes it through (resolved) once the PR
 * is released or abandoned. The PR's URL is the link's global ID, so there
 * is at most one link per PR. A struck-through link stays struck through,
 * and links are never removed, so applying links in any order gives the
 * same result (ADR 0004).
 * @param {TicketContext} context
 * @param {Ticket} ticket
 * @param {PullRequestLink} link
 * @param {RemoteLinks} links the ticket's current remote links
 */
export const syncPullRequestLink = async (
  { jira, changeLog },
  ticket,
  { url, resolved },
  links,
) => {
  const existing = links.find((link) => link.globalId === url);
  const title = pullRequestLinkTitle(url);
  const struckThrough = resolved || Boolean(existing?.object?.status?.resolved);
  if (
    existing &&
    existing.object?.title === title &&
    Boolean(existing.object?.status?.resolved) === struckThrough
  ) {
    return;
  }
  await jira.upsertRemoteLink(ticket.key, {
    globalId: url,
    relationship: "pull request",
    object: {
      url,
      title,
      icon: { url16x16: "https://github.com/favicon.ico", title: "GitHub" },
      status: { resolved: struckThrough },
    },
  });
  changeLog.record({
    target: ticket.key,
    change: "PR link",
    before: existing
      ? `${existing.object?.title ?? ""}${existing.object?.status?.resolved ? " (resolved)" : ""}`
      : "",
    after: `${title}${struckThrough ? " (resolved)" : ""}`,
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
 * Moves a ticket in a managed project forward to a status by the shortest
 * path through its workflow. A ticket is never moved back (ADR 0002): once a
 * PR has landed, later PRs only add PR links. Transitions that ask for a
 * resolution get Fixed.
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
  if (!target || !isForwardMove(ticket.status, target)) return;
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
