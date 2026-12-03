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
 *   node scripts/jira/sync.js pr <number> [--dry-run]
 *   node scripts/jira/sync.js issue <number> [--dry-run]
 *   node scripts/jira/sync.js release --tag <tag> [--dry-run]
 *   node scripts/jira/sync.js release --since <sha> [--dry-run]
 *   node scripts/jira/sync.js event [--pr-file <path>]   (GitHub Actions)
 *
 * Environment: JIRA_PAT, GITHUB_TOKEN (or GH_TOKEN), GITHUB_REPOSITORY
 * (defaults to adobe/alloy), JIRA_BASE_URL (optional).
 */

import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { parseArgs } from "node:util";
import { createChangeLog } from "./changeLog.js";
import { JIRA_BASE_URL, JIRA_HOST, MAIN_BRANCH } from "./config.js";
import { createGit } from "./git.js";
import { createGithubClient } from "./githubClient.js";
import { createJiraClient } from "./jiraClient.js";
import { syncIssue } from "./syncIssue.js";
import { syncPullRequest } from "./syncPullRequest.js";
import { syncReleaseCommit, syncReleasesSince } from "./syncRelease.js";
import { readWorkspacePackages } from "./versions.js";

export const PR_EVENT_WORKFLOW = "Jira Sync PR Event";
export const RELEASE_WORKFLOW = "Version and Publish";

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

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
 * Picks what to sync from a GitHub Actions event.
 * @param {{ eventName: string, payload: any, readPrFile: () => string }} event
 * @returns {{ command: "pr" | "issue", number: number } | { command: "release-tag", tag: string } | { command: "release-since", sha: string } | { command: "none", reason: string }}
 */
export const planEvent = ({ eventName, payload, readPrFile }) => {
  if (eventName === "workflow_run") {
    const run = payload.workflow_run;
    if (run.name === RELEASE_WORKFLOW) {
      if (run.head_branch !== MAIN_BRANCH) {
        return {
          command: "none",
          reason: `${RELEASE_WORKFLOW} ran on ${run.head_branch}`,
        };
      }
      return { command: "release-since", sha: run.head_sha };
    }
    if (run.name === PR_EVENT_WORKFLOW) {
      // Written by an unprivileged run that a fork controls: untrusted.
      return {
        command: "pr",
        number: toPositiveInteger(readPrFile(), "the PR number"),
      };
    }
    return { command: "none", reason: `unexpected workflow ${run.name}` };
  }
  if (eventName === "issues") {
    if (
      payload.action !== "edited" ||
      !payload.changes?.body ||
      payload.issue?.pull_request
    ) {
      return { command: "none", reason: "the issue description didn't change" };
    }
    return { command: "issue", number: payload.issue.number };
  }
  if (eventName === "workflow_dispatch") {
    const inputs = payload.inputs ?? {};
    if (inputs.pr)
      return { command: "pr", number: toPositiveInteger(inputs.pr, "pr") };
    if (inputs.release_tag)
      return { command: "release-tag", tag: inputs.release_tag };
    return { command: "none", reason: "no pr or release_tag input" };
  }
  return { command: "none", reason: `unsupported event ${eventName}` };
};

const usage = () => {
  console.error(
    "Usage: sync.js pr <number> | issue <number> | release (--tag <tag> | --since <sha>) | event [--pr-file <path>]  [--dry-run]",
  );
  process.exit(2);
};

const main = async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "dry-run": { type: "boolean", default: false },
      "pr-file": { type: "string", default: "jira-sync-pr/pr-number" },
      tag: { type: "string" },
      since: { type: "string" },
    },
  });
  const [command, argument] = positionals;
  const dryRun = Boolean(values["dry-run"]);

  /** @type {ReturnType<typeof planEvent>} */
  let plan;
  if (command === "pr" || command === "issue") {
    plan = {
      command,
      number: toPositiveInteger(argument, `the ${command} number`),
    };
  } else if (command === "release" && values.tag) {
    plan = { command: "release-tag", tag: values.tag };
  } else if (command === "release" && values.since) {
    plan = { command: "release-since", sha: values.since };
  } else if (command === "event") {
    const eventPath = process.env.GITHUB_EVENT_PATH;
    if (!eventPath) throw new Error("GITHUB_EVENT_PATH is not set.");
    plan = planEvent({
      eventName: process.env.GITHUB_EVENT_NAME ?? "",
      payload: JSON.parse(fs.readFileSync(eventPath, "utf8")),
      readPrFile: () =>
        fs.readFileSync(/** @type {string} */ (values["pr-file"]), "utf8"),
    });
  } else {
    return usage();
  }
  if (plan.command === "none") {
    console.log(`Nothing to sync: ${plan.reason}.`);
    return;
  }

  const jiraToken = process.env.JIRA_PAT;
  const githubToken = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  if (!jiraToken) throw new Error("JIRA_PAT is not set.");
  if (!githubToken) throw new Error("GITHUB_TOKEN is not set.");

  /** @param {string} message */
  const log = (message) => console.log(message);
  const changeLog = createChangeLog({ log, dryRun });
  const repository = process.env.GITHUB_REPOSITORY ?? "adobe/alloy";
  const context = {
    github: createGithubClient({ token: githubToken, repository, dryRun, log }),
    jira: createJiraClient({
      baseUrl: JIRA_BASE_URL,
      token: jiraToken,
      dryRun,
      log,
    }),
    changeLog,
    repository,
    jiraBaseUrl: JIRA_BASE_URL,
    jiraHost: JIRA_HOST,
    packages: readWorkspacePackages(rootDir),
    log,
  };
  const git = createGit({ cwd: rootDir });

  try {
    if (plan.command === "pr") {
      await syncPullRequest(plan.number, context);
    } else if (plan.command === "issue") {
      await syncIssue(plan.number, context);
    } else if (plan.command === "release-tag") {
      await syncReleaseCommit(git.resolveCommit(plan.tag), context, git);
    } else if (plan.command === "release-since") {
      await syncReleasesSince(plan.sha, context, git);
    }
  } finally {
    const summary = changeLog.renderSummary();
    if (process.env.GITHUB_STEP_SUMMARY) {
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
    } else {
      console.log(`\n${summary}`);
    }
  }
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
