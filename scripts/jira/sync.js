#!/usr/bin/env node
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
 * Jira Sync command line. See scripts/jira/README.md.
 *
 * Plan (GitHub only: reads GitHub and git, posts Ticket check with
 * --post-check, writes a JSON array of Jira changes):
 *   node scripts/jira/sync.js plan pr <number> [--post-check] [--out <file>]
 *   node scripts/jira/sync.js plan pr-event <record.json> [--post-check] [--out <file>]
 *   node scripts/jira/sync.js plan comment-event [--post-check] [--out <file>]
 *   node scripts/jira/sync.js plan release (--tag <tag> | --since <sha>) [--out <file>]
 *
 * Apply (Jira only):
 *   node scripts/jira/sync.js apply <file> [--dry-run]
 *
 * Environment: GITHUB_TOKEN (or GH_TOKEN) to plan, JIRA_PAT to apply,
 * GITHUB_REPOSITORY (defaults to adobe/alloy), GITHUB_API_URL and
 * JIRA_BASE_URL (optional).
 */

import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { parseArgs } from "node:util";
import { applyChanges, validateChanges } from "./applyChanges.js";
import { createChangeLog } from "./changeLog.js";
import { CHECK_NAME, JIRA_BASE_URL, JIRA_HOST, MAIN_BRANCH } from "./config.js";
import { createGit } from "./git.js";
import { createGithubClient } from "./githubClient.js";
import { createJiraClient } from "./jiraClient.js";
import {
  affectedReleaseNames,
  planPullRequest,
  readCommentEvent,
  readPullRequestEventRecord,
} from "./planPullRequest.js";
import { planReleaseCommit, planReleasesSince } from "./planRelease.js";
import {
  collectTicketReferences,
  createWriteAccessCheck,
} from "./references.js";
import { PR_STATE, classifyPullRequest } from "./status.js";
import { readWorkspacePackages } from "./versions.js";

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const repository = process.env.GITHUB_REPOSITORY ?? "adobe/alloy";

/**
 * @param {string | undefined} value
 * @param {string} what
 * @returns {number}
 */
export const toPositiveInteger = (value, what) => {
  const text = (value ?? "").trim();
  if (!/^\d+$/.test(text) || Number(text) === 0) {
    throw new Error(
      `Expected ${what} to be a positive integer, got "${text}".`,
    );
  }
  return Number(text);
};

/**
 * Escapes a workflow command message (::warning::).
 * @param {string} message
 * @returns {string}
 */
const escapeCommand = (message) =>
  message.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");

/** @param {string} message */
const warn = (message) =>
  console.log(
    process.env.GITHUB_ACTIONS
      ? `::warning::${escapeCommand(message)}`
      : `warning: ${message}`,
  );

/** @param {string} markdown */
const writeSummary = (markdown) => {
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  } else {
    console.log(`\n${markdown}`);
  }
};

/**
 * @param {string} file
 * @param {unknown[]} changes
 */
const writePlan = (file, changes) => {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(changes, null, 2)}\n`);
};

/**
 * @param {string} title
 * @param {unknown[]} changes
 * @returns {string} markdown
 */
const renderPlan = (title, changes) =>
  [
    `## ${title}`,
    "",
    changes.length === 0
      ? "No Jira changes."
      : ["```json", JSON.stringify(changes, null, 2), "```"].join("\n"),
    "",
  ].join("\n");

const githubClient = () => {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set.");
  return createGithubClient({
    token,
    repository,
    apiUrl: process.env.GITHUB_API_URL ?? "https://api.github.com",
  });
};

/**
 * Plans a PR from its current state on GitHub, reports Ticket check, and
 * writes the plan.
 * @param {{ number: number, commenter?: string, postCheck: boolean, out: string }} input
 *   `commenter` is the author of the comment that triggered planning.
 * @returns {Promise<number>} exit code
 */
const planPullRequestNumber = async ({ number, commenter, postCheck, out }) => {
  const github = githubClient();
  const canWrite = createWriteAccessCheck(github, warn);
  // A comment by someone without write access doesn't count.
  if (commenter && !(await canWrite(commenter))) {
    console.log(
      `Nothing to plan: ${commenter} doesn't have write access to ${repository}.`,
    );
    return 0;
  }

  const pr = await github.getPull(number);
  const references = await collectTicketReferences(pr, {
    github,
    canWrite,
    repository,
    jiraHost: JIRA_HOST,
  });
  const releaseNames =
    references.linked.length > 0 &&
    classifyPullRequest(pr, MAIN_BRANCH) === PR_STATE.LANDED
      ? await affectedReleaseNames(pr, {
          github,
          packages: readWorkspacePackages(rootDir),
        })
      : [];
  const { changes, check } = planPullRequest({
    pr,
    references,
    releaseNames,
    repository,
  });
  writePlan(out, changes);

  console.log(
    `${CHECK_NAME}: ${check.passed ? "passed" : "failed"} (${check.title})`,
  );
  if (postCheck && pr.state === "open") {
    await github.createCheckRun({
      name: CHECK_NAME,
      headSha: pr.head.sha,
      conclusion: check.passed ? "success" : "failure",
      title: check.title,
      summary: check.summary,
    });
  }
  writeSummary(
    [
      `## ${CHECK_NAME}: ${check.title}`,
      "",
      check.summary,
      "",
      renderPlan(`Jira changes for ${repository}#${pr.number}`, changes),
    ].join("\n"),
  );
  return 0;
};

/**
 * @param {string[]} args
 * @param {{ out: string, tag?: string, since?: string, postCheck: boolean }} options
 * @returns {Promise<number>} exit code
 */
const plan = async ([kind, argument], { out, tag, since, postCheck }) => {
  if (kind === "pr") {
    return planPullRequestNumber({
      number: toPositiveInteger(argument, "the PR number"),
      postCheck,
      out,
    });
  }
  if (kind === "pr-event" && argument) {
    const { number } = readPullRequestEventRecord(
      JSON.parse(fs.readFileSync(argument, "utf8")),
    );
    return planPullRequestNumber({ number, postCheck, out });
  }
  if (kind === "comment-event") {
    const eventPath = process.env.GITHUB_EVENT_PATH;
    if (!eventPath) throw new Error("GITHUB_EVENT_PATH is not set.");
    const { number, commenter } = readCommentEvent(
      JSON.parse(fs.readFileSync(eventPath, "utf8")),
    );
    return planPullRequestNumber({ number, commenter, postCheck, out });
  }
  if (kind === "release" && (tag || since)) {
    const github = githubClient();
    const git = createGit({ cwd: rootDir });
    const context = {
      github,
      canWrite: createWriteAccessCheck(github, warn),
      packages: readWorkspacePackages(rootDir),
      repository,
      jiraHost: JIRA_HOST,
      log: (/** @type {string} */ message) => console.log(message),
    };
    const changes = tag
      ? await planReleaseCommit(git.resolveCommit(tag), context, git)
      : await planReleasesSince(/** @type {string} */ (since), context, git);
    writePlan(out, changes);
    writeSummary(renderPlan("Jira changes for stable releases", changes));
    return 0;
  }
  return usage();
};

/**
 * @param {string | undefined} file
 * @param {{ dryRun: boolean }} options
 * @returns {Promise<number>} exit code
 */
const apply = async (file, { dryRun }) => {
  if (!file) return usage();
  if (!fs.existsSync(file)) {
    console.log(`No Jira changes to apply: ${file} doesn't exist.`);
    return 0;
  }
  const changes = validateChanges(JSON.parse(fs.readFileSync(file, "utf8")), {
    repository,
  });
  if (changes.length === 0) {
    console.log("No Jira changes to apply.");
    return 0;
  }

  const token = process.env.JIRA_PAT;
  if (!token) throw new Error("JIRA_PAT is not set.");
  /** @param {string} message */
  const log = (message) => console.log(message);
  const changeLog = createChangeLog({ log, dryRun });
  try {
    await applyChanges(changes, {
      jira: createJiraClient({ baseUrl: JIRA_BASE_URL, token, dryRun, log }),
      changeLog,
      log,
    });
  } finally {
    writeSummary(changeLog.renderSummary());
  }
  return 0;
};

const usage = () => {
  console.error(
    [
      "Usage:",
      "  sync.js plan pr <number> [--post-check] [--out <file>]",
      "  sync.js plan pr-event <record.json> [--post-check] [--out <file>]",
      "  sync.js plan comment-event [--post-check] [--out <file>]",
      "  sync.js plan release (--tag <tag> | --since <sha>) [--out <file>]",
      "  sync.js apply <file> [--dry-run]",
    ].join("\n"),
  );
  return 2;
};

const main = async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", default: false },
      "post-check": { type: "boolean", default: false },
      out: { type: "string", default: "jira-changes.json" },
      tag: { type: "string" },
      since: { type: "string" },
    },
  });
  const [command, ...args] = positionals;
  if (command === "plan") {
    return plan(args, {
      out: /** @type {string} */ (values.out),
      tag: values.tag,
      since: values.since,
      postCheck: Boolean(values["post-check"]),
    });
  }
  if (command === "apply") {
    return apply(args[0], { dryRun: Boolean(values["dry-run"]) });
  }
  return usage();
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    },
  );
}
