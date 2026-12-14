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
  planReleaseCommit,
  planReleasesSince,
  pullRequestNumberFromSubject,
} from "./planRelease.js";
import { createWriteAccessCheck } from "./references.js";
import {
  WORKSPACE_PACKAGES,
  createFakeGithub,
  jiraUrl,
  makeComment,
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
    commitDate: () => "2026-12-10",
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

const changeset = (pkg) => `---\n"${pkg}": patch\n---\n\nA change.\n`;

/** PR #100 changes core (so every SDK); #102 changes the Web SDK. */
const createReleaseGithub = () =>
  createFakeGithub({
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
        `Fixes ${jiraUrl("PDCL-2")}\nFixes ${jiraUrl("PDCL-1")}`,
      ),
      makePull({ number: 103, body: `Fixes ${jiraUrl("PDCL-2")}` }),
    ],
    files: {
      100: [{ filename: ".changeset/core.md", status: "added" }],
      102: [{ filename: ".changeset/web.md", status: "added" }],
    },
    contents: {
      "c1:.changeset/core.md": changeset("@adobe/alloy-core"),
      "c4:.changeset/web.md": changeset("@adobe/alloy"),
    },
  });

const context = (github) => ({
  github,
  canWrite: createWriteAccessCheck(github, () => {}),
  packages: WORKSPACE_PACKAGES,
  repository: "adobe/alloy",
  jiraHost: "jira.corp.adobe.com",
  log: () => {},
});

const link = (number) => ({
  url: `https://github.com/adobe/alloy/pull/${number}`,
  resolved: true,
});

describe("planReleaseCommit", () => {
  it("closes released tickets with their release versions, then releases the versions", async () => {
    const changes = await planReleaseCommit(
      "r2",
      context(createReleaseGithub()),
      createFakeGit(HISTORY),
    );

    expect(changes).toEqual([
      {
        ticket: "PDCL-2",
        links: [link(102)],
        addFixVersions: [
          "Alloy Web SDK 2.38.0",
          "Alloy Web SDK Extension 2.40.0",
        ],
        removeFixVersions: [
          "Alloy Web SDK Next",
          "Alloy Web SDK Extension Next",
        ],
        status: "Closed",
      },
      {
        // Linked from two released PRs.
        ticket: "PDCL-1",
        links: [link(102), link(100)],
        addFixVersions: [
          "Alloy Web SDK 2.38.0",
          "Alloy Core 1.5.0",
          "Alloy Web SDK Extension 2.40.0",
        ],
        removeFixVersions: [
          "Alloy Web SDK Next",
          "Alloy Core Next",
          "Alloy Web SDK Extension Next",
        ],
        status: "Closed",
      },
      {
        ticket: "PDCL-9",
        links: [link(100)],
        addFixVersions: [
          "Alloy Web SDK 2.38.0",
          "Alloy Core 1.5.0",
          "Alloy Web SDK Extension 2.40.0",
        ],
        removeFixVersions: [
          "Alloy Web SDK Next",
          "Alloy Core Next",
          "Alloy Web SDK Extension Next",
        ],
        status: "Closed",
      },
      ...[
        "Alloy Web SDK 2.38.0",
        "Alloy Core 1.5.0",
        "Alloy Web SDK Extension 2.40.0",
      ].map((releaseVersion) => ({
        releaseVersion,
        project: "PDCL",
        releaseDate: "2026-12-10",
      })),
    ]);
  });

  it("closes tickets of released PRs without changesets, without fix versions", async () => {
    const github = createFakeGithub({
      pulls: [landed(102, "c4", `Fixes ${jiraUrl("PDCL-2")}`)],
    });
    const changes = await planReleaseCommit(
      "r2",
      context(github),
      createFakeGit(HISTORY),
    );
    expect(changes[0]).toEqual({
      ticket: "PDCL-2",
      links: [link(102)],
      status: "Closed",
    });
  });

  it("uses only text by people with write access, and links mentioned tickets", async () => {
    const github = createFakeGithub({
      pulls: [
        landed(102, "c4", `Fixes ${jiraUrl("PDCL-7")}`),
        {
          ...landed(100, "c1", `Fixes ${jiraUrl("PDCL-8")}`),
          user: { login: "outsider" },
          head: { sha: "x", repo: { full_name: "outsider/alloy" } },
        },
      ],
      comments: {
        100: [
          makeComment("maintainer", `Fixes ${jiraUrl("PDCL-2")}`),
          makeComment("outsider", `Fixes ${jiraUrl("PDCL-9")}`),
        ],
        102: [makeComment("maintainer", `Follow-up to ${jiraUrl("OTHER-1")}`)],
      },
      permissions: { maintainer: "write" },
    });
    const changes = await planReleaseCommit(
      "r2",
      context(github),
      createFakeGit(HISTORY),
    );
    expect(changes.filter((c) => c.ticket)).toEqual([
      {
        ticket: "PDCL-7",
        links: [link(102)],
        status: "Closed",
      },
      { ticket: "OTHER-1", links: [link(102)] },
      { ticket: "PDCL-2", links: [link(100)], status: "Closed" },
    ]);
  });

  it("plans nothing for a commit without stable tags", async () => {
    expect(
      await planReleaseCommit(
        "c3",
        context(createReleaseGithub()),
        createFakeGit(HISTORY),
      ),
    ).toEqual([]);
  });
});

describe("planReleasesSince", () => {
  it("plans stable releases after the triggering commit only", async () => {
    const changes = await planReleasesSince(
      "c4",
      context(createReleaseGithub()),
      createFakeGit(HISTORY),
    );
    expect(changes.filter((c) => c.ticket).map((c) => c.ticket)).toEqual([
      "PDCL-2",
      "PDCL-1",
      "PDCL-9",
    ]);
  });

  it("plans nothing after a beta release", async () => {
    expect(
      await planReleasesSince(
        "c3",
        context(createReleaseGithub()),
        createFakeGit(HISTORY.slice(0, 4)),
      ),
    ).toEqual([]);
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
