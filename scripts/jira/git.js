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
 * Git queries for finding stable releases and the commits they include. Needs
 * a checkout of main with full history and tags.
 */

import { execFileSync } from "child_process";
import { parseTag } from "../createGithubReleases.js";
import { isStableVersion } from "./versions.js";

/**
 * @typedef {{ name: string, version: string }} StableTag
 * @typedef {{ sha: string, subject: string }} Commit
 */

/**
 * @param {{ cwd?: string, run?: (args: string[]) => string }} [options]
 */
export const createGit = ({
  cwd = process.cwd(),
  run = (args) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    }),
} = {}) => {
  /** @type {Map<string, string[]> | undefined} */
  let tagsByCommit;

  const getTagsByCommit = () => {
    if (!tagsByCommit) {
      tagsByCommit = new Map();
      const output = run([
        "for-each-ref",
        "--format=%(objectname) %(*objectname) %(refname:strip=2)",
        "refs/tags",
      ]);
      for (const line of output.split("\n")) {
        if (!line.trim()) continue;
        const [object, peeled, ...name] = line.split(" ");
        const commit = peeled || object;
        const tags = tagsByCommit.get(commit) ?? [];
        tags.push(name.join(" "));
        tagsByCommit.set(commit, tags);
      }
    }
    return tagsByCommit;
  };

  /**
   * @param {string} sha
   * @returns {StableTag[]}
   */
  const stableTagsAt = (sha) =>
    (getTagsByCommit().get(sha) ?? [])
      .map(parseTag)
      .filter((tag) => tag !== null && isStableVersion(tag.newVersion))
      .map((tag) => ({
        name: /** @type {NonNullable<typeof tag>} */ (tag).name,
        version: /** @type {NonNullable<typeof tag>} */ (tag).newVersion,
      }));

  /**
   * @param {string} ref
   * @returns {string[]} first-parent history from ref, newest first
   */
  const firstParentHistory = (ref) => {
    try {
      return run(["rev-list", "--first-parent", ref])
        .split("\n")
        .filter(Boolean);
    } catch {
      return [];
    }
  };

  return {
    stableTagsAt,

    /**
     * @param {string} ref a tag, branch, or SHA
     * @returns {string} commit SHA
     */
    resolveCommit: (ref) => run(["rev-list", "-n", "1", ref]).trim(),

    /**
     * A commit's committer date, as YYYY-MM-DD. The same on every run, unlike
     * today's date, so a release plan is the same however often it is made.
     * @param {string} sha
     * @returns {string}
     */
    commitDate: (sha) => run(["log", "-1", "--format=%cs", sha]).trim(),

    /**
     * The closest earlier commit on main's first-parent history that has a
     * stable tag.
     * @param {string} sha
     * @returns {string | null}
     */
    previousStableReleaseCommit(sha) {
      return (
        firstParentHistory(`${sha}^`).find(
          (commit) => stableTagsAt(commit).length > 0,
        ) ?? null
      );
    },

    /**
     * Commits after `from` up to and including `to` on the first-parent
     * history, newest first.
     * @param {string} from
     * @param {string} to
     * @returns {Commit[]}
     */
    commitsBetween(from, to) {
      return run([
        "log",
        "--first-parent",
        "--format=%H%x09%s",
        `${from}..${to}`,
      ])
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [sha, ...subject] = line.split("\t");
          return { sha, subject: subject.join("\t") };
        });
    },

    /**
     * Commits with stable tags from `sha` (inclusive) to HEAD, oldest first.
     * Empty when `sha` isn't on HEAD's first-parent history.
     * @param {string} sha
     * @returns {string[]}
     */
    stableReleaseCommitsSince(sha) {
      const history = firstParentHistory("HEAD");
      const index = history.indexOf(sha);
      if (index === -1) return [];
      return history
        .slice(0, index + 1)
        .filter((commit) => stableTagsAt(commit).length > 0)
        .reverse();
    },
  };
};

/** @typedef {ReturnType<typeof createGit>} Git */
