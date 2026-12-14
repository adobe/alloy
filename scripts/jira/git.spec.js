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

import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createGit } from "./git.js";

describe("createGit", () => {
  let dir;
  const git = (...args) =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  const commit = (message) => {
    git("commit", "--allow-empty", "-q", "-m", message);
    return git("rev-parse", "HEAD");
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "jira-sync-git-"));
    git("init", "-q", "-b", "main");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    git("config", "commit.gpgsign", "false");
    git("config", "tag.gpgsign", "false");
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("reads a commit's date", () => {
    const sha = commit("chore: publish");
    expect(createGit({ cwd: dir }).commitDate(sha)).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
  });

  it("finds stable releases and the commits between them", () => {
    const first = commit("chore: publish");
    git("tag", "@adobe/alloy@2.37.1");
    git("tag", "-a", "-m", "core", "@adobe/alloy-core@1.4.1");
    const feature = commit("Added a thing (#100)");
    commit("chore: publish [skip ci]");
    git("tag", "@adobe/alloy@2.38.0-beta.0");
    const release = commit("chore: publish [skip ci]");
    git("tag", "@adobe/alloy@2.38.0");
    commit("chore: re-enter beta pre mode [skip ci]");

    const repo = createGit({ cwd: dir });

    expect(repo.stableTagsAt(first)).toEqual(
      expect.arrayContaining([
        { name: "@adobe/alloy", version: "2.37.1" },
        { name: "@adobe/alloy-core", version: "1.4.1" },
      ]),
    );
    expect(repo.stableTagsAt(release)).toEqual([
      { name: "@adobe/alloy", version: "2.38.0" },
    ]);
    expect(repo.resolveCommit("@adobe/alloy-core@1.4.1")).toBe(first);
    expect(repo.previousStableReleaseCommit(release)).toBe(first);
    expect(repo.previousStableReleaseCommit(first)).toBeNull();
    expect(repo.commitsBetween(first, release).map((c) => c.subject)).toEqual([
      "chore: publish [skip ci]",
      "chore: publish [skip ci]",
      "Added a thing (#100)",
    ]);
    expect(repo.stableReleaseCommitsSince(feature)).toEqual([release]);
    expect(repo.stableReleaseCommitsSince("not-a-commit")).toEqual([]);
  });
});
