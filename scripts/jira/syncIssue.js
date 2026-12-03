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
 * Re-syncs the open PRs that link an issue, after its description changes.
 */

import { parsePullRequestDescription } from "./links.js";
import { syncPullRequest } from "./syncPullRequest.js";

/**
 * @param {number} number issue number
 * @param {import("./syncPullRequest.js").SyncContext} context
 */
export const syncIssue = async (number, context) => {
  const { github, repository, jiraHost, log } = context;
  const issue = await github.getIssue(number);
  if (!issue || issue.pull_request) {
    log(`#${number} isn't an issue; nothing to do.`);
    return;
  }
  const pulls = (await github.listOpenPulls()).filter((pr) =>
    parsePullRequestDescription(pr.body, {
      repository,
      jiraHost,
    }).issues.includes(number),
  );
  log(
    `Open PRs linking issue #${number}: ${
      pulls.map((pr) => `#${pr.number}`).join(", ") || "none"
    }`,
  );
  for (const pr of pulls) {
    await syncPullRequest(pr.number, context);
  }
};
