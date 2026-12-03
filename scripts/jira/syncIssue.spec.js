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

import { describe, expect, it } from "vitest";
import { syncIssue } from "./syncIssue.js";
import {
  createFakeGithub,
  createFakeJira,
  createTestContext,
  jiraUrl,
  makePull,
} from "./testFakes.js";

describe("syncIssue", () => {
  it("re-syncs the open PRs that link the issue", async () => {
    const github = createFakeGithub({
      pulls: [
        makePull({ number: 100, body: "Fixes #7" }),
        makePull({ number: 101, body: "See #7", head: { sha: "other" } }),
        makePull({ number: 102, state: "closed", body: "Fixes #7" }),
      ],
      issues: [{ number: 7, body: `Tracked in ${jiraUrl("PDCL-1")}` }],
    });
    const jira = createFakeJira({
      tickets: [{ key: "PDCL-1", status: "New" }],
    });

    await syncIssue(7, createTestContext({ github, jira }));

    expect(github.checks).toEqual([
      expect.objectContaining({ headSha: "head-sha", conclusion: "success" }),
    ]);
    expect(jira.ticket("PDCL-1").status).toBe("Review");
  });

  it("ignores pull requests", async () => {
    const github = createFakeGithub({
      issues: [{ number: 7, body: "", pull_request: {} }],
    });
    const jira = createFakeJira();
    await syncIssue(7, createTestContext({ github, jira }));
    expect(github.checks).toEqual([]);
  });
});
