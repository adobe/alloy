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
  pullRequestNumberFromSubject,
  syncReleaseCommit,
  syncReleasesSince,
} from "./syncRelease.js";
import {
  createFakeGithub,
  createFakeJira,
  createTestContext,
  jiraUrl,
  makePull,
} from "./testFakes.js";

/**
 * A fake git with a first-parent history (oldest first) and tags.
 * @param {Array<{ sha: string, subject?: string, tags?: string[] }>} history
 */
const createFakeGit = (history) => {
  const tagsOf = (sha) =>
    (history.find((c) => c.sha === sha)?.tags ?? [])
      .map((tag) => {
        const at = tag.lastIndexOf("@");
        return { name: tag.slice(0, at), version: tag.slice(at + 1) };
      })
      .filter((tag) => /^\d+\.\d+\.\d+$/.test(tag.version));
  const index = (sha) => history.findIndex((c) => c.sha === sha);
  return {
    stableTagsAt: tagsOf,
    resolveCommit: (tag) => history.find((c) => c.tags?.includes(tag)).sha,
    previousStableReleaseCommit: (sha) =>
      history
        .slice(0, index(sha))
        .reverse()
        .find((c) => tagsOf(c.sha).length > 0)?.sha ?? null,
    commitsBetween: (from, to) =>
      history
        .slice(index(from) + 1, index(to) + 1)
        .reverse()
        .map(({ sha, subject = "" }) => ({ sha, subject })),
    stableReleaseCommitsSince: (sha) =>
      index(sha) === -1
        ? []
        : history
            .slice(index(sha))
            .filter((c) => tagsOf(c.sha).length > 0)
            .map((c) => c.sha),
  };
};

const HISTORY = [
  { sha: "r1", subject: "chore: publish", tags: ["@adobe/alloy@2.37.1"] },
  { sha: "c1", subject: "Added a thing (#100)" },
  { sha: "c2", subject: "Bump x from 1 to 2 (#101)" },
  {
    sha: "c3",
    subject: "chore: publish [skip ci]",
    tags: ["@adobe/alloy@2.38.0-beta.0"],
  },
  { sha: "c4", subject: "Fixed a bug (#102)" },
  { sha: "x1", subject: "chore: exit prerelease mode for stable release" },
  {
    sha: "r2",
    subject: "chore: publish [skip ci]",
    tags: [
      "@adobe/alloy@2.38.0",
      "@adobe/alloy-core@1.5.0",
      "reactor-extension-alloy@2.40.0",
      "@adobe/alloy-sandbox-browser@0.1.12",
    ],
  },
];

const landed = (number, sha, body) =>
  makePull({
    number,
    state: "closed",
    merged_at: "2026-12-01T00:00:00Z",
    merge_commit_sha: sha,
    body,
  });

describe("syncReleaseCommit", () => {
  const setup = () => {
    const github = createFakeGithub({
      pulls: [
        landed(
          100,
          "c1",
          `Fixes ${jiraUrl("PDCL-1")}\nFixes ${jiraUrl("PDCL-9")}`,
        ),
        landed(101, "c2", ""),
        landed(
          102,
          "c4",
          `Fixes ${jiraUrl("PDCL-2")}\nFixes ${jiraUrl("PDCL-3")}`,
        ),
        makePull({ number: 103, body: `Fixes ${jiraUrl("PDCL-2")}` }),
      ],
    });
    const jira = createFakeJira({
      tickets: [
        {
          key: "PDCL-1",
          status: "Verification",
          fixVersions: ["Alloy Web SDK Next", "Alloy Core Next", "AEP27.1"],
        },
        // Has another PR (#103) still open: closed and locked anyway.
        {
          key: "PDCL-2",
          status: "Review",
          fixVersions: ["Alloy Web SDK Next"],
        },
        // Already released earlier: left alone.
        {
          key: "PDCL-3",
          status: "Closed",
          fixVersions: ["Alloy Web SDK 2.37.1"],
        },
        // Next version for a package that didn't release.
        {
          key: "PDCL-9",
          status: "Verification",
          fixVersions: ["Alloy Server SDK Next"],
        },
      ],
      versions: [{ project: "PDCL", name: "Alloy Web SDK 2.38.0" }],
    });
    const context = createTestContext({ github, jira });
    return { github, jira, context, git: createFakeGit(HISTORY) };
  };

  it("moves tickets to release versions, closes them, and releases the versions", async () => {
    const { jira, context, git } = setup();

    await syncReleaseCommit("r2", context, git);

    expect(jira.ticket("PDCL-1")).toMatchObject({
      status: "Closed",
      resolution: "Fixed",
      fixVersions: ["AEP27.1", "Alloy Web SDK 2.38.0", "Alloy Core 1.5.0"],
    });
    expect(jira.ticket("PDCL-1").links[0].object.status).toEqual({
      resolved: true,
    });
    expect(jira.ticket("PDCL-2")).toMatchObject({
      status: "Closed",
      fixVersions: ["Alloy Web SDK 2.38.0"],
    });
    expect(jira.ticket("PDCL-3").links).toEqual([]);

    const versions = await jira.getVersions("PDCL");
    expect(versions.map(({ name, released }) => ({ name, released }))).toEqual([
      { name: "Alloy Web SDK 2.38.0", released: true },
      { name: "Alloy Core 1.5.0", released: true },
      { name: "Alloy Web SDK Extension 2.40.0", released: true },
    ]);
    expect(context.changeLog.warnings).toContain(
      "PDCL-9 still has Alloy Server SDK Next, but that package wasn't in this release. Fix it by hand.",
    );
  });

  it("does nothing for a commit without stable tags", async () => {
    const { jira, context, git } = setup();
    await syncReleaseCommit("c3", context, git);
    expect(jira.writes).toEqual([]);
  });

  it("is safe to run twice", async () => {
    const { jira, context, git } = setup();
    await syncReleaseCommit("r2", context, git);
    const writes = jira.writes.length;
    await syncReleaseCommit("r2", context, git);
    expect(jira.writes.length).toBe(writes);
  });
});

describe("syncReleasesSince", () => {
  it("syncs stable releases after the triggering commit only", async () => {
    const github = createFakeGithub({
      pulls: [landed(102, "c4", `Fixes ${jiraUrl("PDCL-2")}`)],
    });
    const jira = createFakeJira({
      tickets: [{ key: "PDCL-2", status: "Verification" }],
    });
    const context = createTestContext({ github, jira });
    const git = createFakeGit(HISTORY);

    await syncReleasesSince("c4", context, git);
    expect(jira.ticket("PDCL-2").status).toBe("Closed");
  });

  it("does nothing after a beta release", async () => {
    const jira = createFakeJira();
    const context = createTestContext({ github: createFakeGithub(), jira });
    await syncReleasesSince("c3", context, createFakeGit(HISTORY.slice(0, 4)));
    expect(jira.writes).toEqual([]);
  });
});

describe("pullRequestNumberFromSubject", () => {
  it("reads squash and merge commit subjects", () => {
    expect(pullRequestNumberFromSubject("Added a thing (#1607)")).toBe(1607);
    expect(pullRequestNumberFromSubject('Revert "Added (#12)" (#13)')).toBe(13);
    expect(
      pullRequestNumberFromSubject("Merge pull request #44 from adobe/x"),
    ).toBe(44);
    expect(pullRequestNumberFromSubject("chore: publish [skip ci]")).toBeNull();
  });
});
