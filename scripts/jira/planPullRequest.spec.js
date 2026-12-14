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
import {
  affectedReleaseNames,
  planPullRequest,
  readCommentEvent,
  readPullRequestEventRecord,
} from "./planPullRequest.js";
import { WORKSPACE_PACKAGES, createFakeGithub, makePull } from "./testFakes.js";

const PR_URL = "https://github.com/adobe/alloy/pull/100";
const LINK = { url: PR_URL, resolved: false };

const references = (overrides = {}) => ({
  linked: [],
  mentioned: [],
  descriptionTrusted: true,
  ignoredLinked: [],
  ...overrides,
});

const plan = (pr, refs, options = {}) =>
  planPullRequest({
    pr,
    references: references(refs),
    repository: "adobe/alloy",
    ...options,
  });

const landed = (overrides = {}) =>
  makePull({
    state: "closed",
    merged_at: "2026-12-01T00:00:00Z",
    merge_commit_sha: "merge-sha",
    ...overrides,
  });

describe("planPullRequest", () => {
  it("links an open PR's tickets, moves linked ones to Review, and links mentioned ones only", () => {
    const result = plan(makePull(), {
      linked: ["PDCL-1"],
      mentioned: ["OTHER-2"],
    });
    expect(result.changes).toEqual([
      { ticket: "PDCL-1", links: [LINK], status: "Review" },
      { ticket: "OTHER-2", links: [LINK] },
    ]);
    expect(result.check).toMatchObject({
      passed: true,
      title: "Linked to PDCL-1",
    });
    expect(result.check.summary).toContain(
      "It also links this PR from OTHER-2.",
    );
  });

  it("moves a draft PR's linked tickets to In Progress", () => {
    expect(
      plan(makePull({ draft: true }), { linked: ["PDCL-1"] }).changes,
    ).toEqual([{ ticket: "PDCL-1", links: [LINK], status: "In Progress" }]);
  });

  it("moves a landed PR's linked tickets to Verification and adds next versions", () => {
    const { changes } = plan(
      landed(),
      { linked: ["PDCL-1"], mentioned: ["PDCL-2"] },
      { releaseNames: ["Alloy Web SDK", "Alloy Core"] },
    );
    expect(changes).toEqual([
      {
        ticket: "PDCL-1",
        links: [LINK],
        status: "Verification",
        addFixVersions: ["Alloy Web SDK Next", "Alloy Core Next"],
      },
      { ticket: "PDCL-2", links: [LINK] },
    ]);
  });

  it("keeps a PR merged into another branch in Review, without next versions", () => {
    const { changes } = plan(
      landed({ base: { ref: "feature" } }),
      { linked: ["PDCL-1"] },
      { releaseNames: ["Alloy Web SDK"] },
    );
    expect(changes).toEqual([
      { ticket: "PDCL-1", links: [LINK], status: "Review" },
    ]);
  });

  it("strikes through an abandoned PR's links without moving its tickets", () => {
    const result = plan(makePull({ state: "closed" }), {
      linked: ["PDCL-1"],
    });
    expect(result.changes).toEqual([
      { ticket: "PDCL-1", links: [{ ...LINK, resolved: true }] },
    ]);
    expect(result.check.passed).toBe(true);
  });

  it("fails Ticket check for an open PR without a linked ticket, and still links mentioned tickets", () => {
    const result = plan(makePull(), { mentioned: ["PDCL-3"] });
    expect(result.check).toMatchObject({
      passed: false,
      title: "No linked ticket",
    });
    expect(result.check.summary).toContain(
      "in a comment by someone with write access",
    );
    expect(result.changes).toEqual([{ ticket: "PDCL-3", links: [LINK] }]);
  });

  it("explains why an outside contributor's description doesn't count", () => {
    const result = plan(makePull(), {
      descriptionTrusted: false,
      ignoredLinked: ["PDCL-1"],
    });
    expect(result.changes).toEqual([]);
    expect(result.check).toMatchObject({
      passed: false,
      summary:
        "The description links PDCL-1, but its author doesn't have write access to adobe/alloy, so it doesn't count. A maintainer can link a ticket with a comment such as `Fixes https://jira.corp.adobe.com/browse/PDCL-12345`.",
    });
  });

  it("passes Ticket check for a closed PR without a linked ticket", () => {
    expect(plan(landed(), {}).check.passed).toBe(true);
  });

  it("skips Dependabot PRs", () => {
    const result = plan(makePull({ user: { login: "dependabot[bot]" } }), {
      linked: ["PDCL-1"],
    });
    expect(result.changes).toEqual([]);
    expect(result.check).toMatchObject({
      passed: true,
      title: "No ticket needed",
    });
  });
});

describe("affectedReleaseNames", () => {
  it("reads the PR's changesets at its landing commit, plus dependents", async () => {
    const github = createFakeGithub({
      files: {
        100: [
          { filename: ".changeset/a.md", status: "added" },
          { filename: ".changeset/README.md", status: "modified" },
          { filename: ".changeset/gone.md", status: "removed" },
          { filename: "packages/core/src/x.js", status: "modified" },
        ],
      },
      contents: {
        "merge-sha:.changeset/a.md": '---\n"@adobe/alloy-core": patch\n---\n',
      },
    });
    expect(
      await affectedReleaseNames(landed(), {
        github,
        packages: WORKSPACE_PACKAGES,
      }),
    ).toEqual([
      "Alloy Web SDK",
      "Alloy Web SDK Extension",
      "Alloy Server SDK",
      "Alloy Core",
    ]);
  });
});

describe("readPullRequestEventRecord", () => {
  it("reads the PR number", () => {
    expect(readPullRequestEventRecord({ number: 7, extra: "x" })).toEqual({
      number: 7,
    });
  });

  it("rejects a record without a valid PR number", () => {
    for (const record of [{}, { number: "7" }, { number: 0 }, null]) {
      expect(() => readPullRequestEventRecord(record)).toThrow(
        "no valid PR number",
      );
    }
  });
});

describe("readCommentEvent", () => {
  it("reads the PR and the commenter", () => {
    expect(
      readCommentEvent({
        action: "edited",
        issue: { number: 100, pull_request: {} },
        comment: { body: "now", user: { login: "maintainer" } },
      }),
    ).toEqual({ number: 100, commenter: "maintainer" });
  });

  it("rejects comments on issues", () => {
    expect(() =>
      readCommentEvent({ action: "created", issue: { number: 1 } }),
    ).toThrow("isn't on a PR");
  });
});
