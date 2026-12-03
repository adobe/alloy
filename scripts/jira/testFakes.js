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

/**
 * In-memory Jira and GitHub fakes for Jira Sync tests. They follow the same
 * interfaces as jiraClient.js and githubClient.js.
 */

import { createChangeLog } from "./changeLog.js";
import { COMMENT_AUTHOR, MANAGED_PROJECTS } from "./config.js";

const clone = (value) => structuredClone(value);

/**
 * @param {{ tickets?: object[], versions?: object[] }} [seed]
 */
export const createFakeJira = ({ tickets = [], versions = [] } = {}) => {
  const ticketsByKey = new Map(
    tickets.map((ticket) => [
      ticket.key,
      {
        project: ticket.key.split("-")[0],
        issueType: "Story",
        status: "New",
        fixVersions: [],
        links: [],
        ...clone(ticket),
      },
    ]),
  );
  const versionsByProject = new Map();
  let nextVersionId = 1000;
  for (const version of versions) {
    const list = versionsByProject.get(version.project) ?? [];
    list.push({
      id: String(nextVersionId++),
      released: false,
      ...clone(version),
    });
    versionsByProject.set(version.project, list);
  }
  const writes = [];
  const get = (key) => {
    const ticket = ticketsByKey.get(key);
    if (!ticket) throw new Error(`No ticket ${key}`);
    return ticket;
  };

  return {
    dryRun: false,
    writes,
    ticket: (key) => ticketsByKey.get(key),

    async getTicket(key) {
      const ticket = ticketsByKey.get(key);
      if (!ticket) return null;
      return {
        key: ticket.key,
        project: ticket.project,
        issueType: ticket.issueType,
        status: ticket.status,
        fixVersions: [...ticket.fixVersions],
      };
    },

    async getTransitions(key) {
      const ticket = get(key);
      const workflow =
        MANAGED_PROJECTS[ticket.project]?.workflows[ticket.issueType] ?? {};
      return (workflow[ticket.status] ?? []).map((to) => ({
        id: `${ticket.status}->${to}`,
        name: to,
        to: { name: to },
        fields: ["Verification", "Closed"].includes(to)
          ? { resolution: { required: true } }
          : {},
      }));
    },

    async transition(key, id, fields) {
      writes.push({ type: "transition", key, id, fields });
      const ticket = get(key);
      const [from, to] = id.split("->");
      if (ticket.status !== from) throw new Error(`Bad transition ${id}`);
      ticket.status = to;
      if (fields?.resolution) ticket.resolution = fields.resolution.name;
    },

    async getRemoteLinks(key) {
      return clone(get(key).links);
    },

    async upsertRemoteLink(key, link) {
      writes.push({ type: "upsertRemoteLink", key, link });
      const ticket = get(key);
      ticket.links = [
        ...ticket.links.filter((l) => l.globalId !== link.globalId),
        clone(link),
      ];
    },

    async deleteRemoteLink(key, globalId) {
      writes.push({ type: "deleteRemoteLink", key, globalId });
      const ticket = get(key);
      ticket.links = ticket.links.filter((l) => l.globalId !== globalId);
    },

    async updateFixVersions(key, { add = [], remove = [] }) {
      writes.push({ type: "updateFixVersions", key, add, remove });
      const ticket = get(key);
      ticket.fixVersions = [
        ...ticket.fixVersions.filter((name) => !remove.includes(name)),
        ...add,
      ];
    },

    async getVersions(project) {
      if (!versionsByProject.has(project)) versionsByProject.set(project, []);
      return versionsByProject.get(project);
    },

    async createVersion(project, name, { released = false, releaseDate } = {}) {
      writes.push({ type: "createVersion", project, name, released });
      const version = {
        id: String(nextVersionId++),
        project,
        name,
        released,
        releaseDate,
      };
      (await this.getVersions(project)).push(version);
      return version;
    },

    async updateVersion(version, fields) {
      writes.push({ type: "updateVersion", name: version.name, fields });
      Object.assign(version, fields);
    },
  };
};

/**
 * A GitHub pull request as the REST API returns it.
 * @param {object} overrides
 */
export const makePull = (overrides = {}) => ({
  number: 100,
  title: "Added a thing",
  html_url: `https://github.com/adobe/alloy/pull/${overrides.number ?? 100}`,
  state: "open",
  draft: false,
  merged_at: null,
  merge_commit_sha: null,
  body: "",
  base: { ref: "main" },
  head: { sha: "head-sha", repo: { full_name: "adobe/alloy" } },
  user: { login: "octocat" },
  author_association: "MEMBER",
  ...overrides,
});

/**
 * @param {{ pulls?: object[], issues?: object[], files?: Record<number, object[]>, contents?: Record<string, string>, comments?: Record<number, object[]> }} [seed]
 */
export const createFakeGithub = ({
  pulls = [],
  issues = [],
  files = {},
  contents = {},
  comments = {},
} = {}) => {
  const checks = [];
  const commentsByNumber = new Map(
    Object.entries(comments).map(([n, list]) => [Number(n), clone(list)]),
  );
  let nextCommentId = 1;
  const findPull = (number) => pulls.find((pr) => pr.number === number);

  return {
    repository: "adobe/alloy",
    checks,
    comments: (number) => commentsByNumber.get(number) ?? [],

    async getPull(number) {
      const pr = findPull(number);
      if (!pr) throw new Error(`No PR #${number}`);
      return clone(pr);
    },
    async getPullOrNull(number) {
      const pr = findPull(number);
      return pr ? clone(pr) : null;
    },
    async listOpenPulls() {
      return clone(pulls.filter((pr) => pr.state === "open"));
    },
    async listPullsForCommit(sha) {
      return clone(pulls.filter((pr) => pr.merge_commit_sha === sha));
    },
    async listPullFiles(number) {
      return clone(files[number] ?? []);
    },
    async getFileContent(path, ref) {
      return contents[`${ref}:${path}`] ?? null;
    },
    async getIssue(number) {
      const issue = issues.find((i) => i.number === number);
      return issue ? clone(issue) : null;
    },
    async listIssueComments(number) {
      return clone(commentsByNumber.get(number) ?? []);
    },
    async createComment(number, body) {
      const list = commentsByNumber.get(number) ?? [];
      list.push({ id: nextCommentId++, body, user: { login: COMMENT_AUTHOR } });
      commentsByNumber.set(number, list);
    },
    async updateComment(id, body) {
      for (const list of commentsByNumber.values()) {
        const comment = list.find((c) => c.id === id);
        if (comment) comment.body = body;
      }
    },
    async createCheckRun(check) {
      checks.push(check);
    },
  };
};

export const WORKSPACE_PACKAGES = [
  { name: "@adobe/alloy-core", dependencies: [] },
  { name: "@adobe/alloy", dependencies: ["@adobe/alloy-core"] },
  { name: "@adobe/alloy-node", dependencies: ["@adobe/alloy-core"] },
  { name: "reactor-extension-alloy", dependencies: ["@adobe/alloy"] },
  {
    name: "@adobe/alloy-sandbox-browser",
    dependencies: ["@adobe/alloy", "@adobe/alloy-core"],
  },
];

/**
 * @param {{ github: object, jira: object }} clients
 */
export const createTestContext = ({ github, jira }) => ({
  github,
  jira,
  changeLog: createChangeLog({ log: () => {} }),
  repository: "adobe/alloy",
  jiraBaseUrl: "https://jira.corp.adobe.com",
  jiraHost: "jira.corp.adobe.com",
  packages: WORKSPACE_PACKAGES,
  log: () => {},
});

/**
 * @param {string} key
 * @returns {string}
 */
export const jiraUrl = (key) => `https://jira.corp.adobe.com/browse/${key}`;
