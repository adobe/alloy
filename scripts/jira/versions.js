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
 * Release names, fix versions, affected packages, and locked tickets.
 */

import fs from "fs";
import path from "path";
import { RELEASE_NAMES, STATUS } from "./config.js";

/**
 * @param {string} releaseName e.g. "Alloy Web SDK"
 * @returns {string} e.g. "Alloy Web SDK Next"
 */
export const nextVersionName = (releaseName) => `${releaseName} Next`;

/**
 * @param {string} releaseName e.g. "Alloy Web SDK"
 * @param {string} version e.g. "2.38.0"
 * @returns {string} e.g. "Alloy Web SDK 2.38.0"
 */
export const releaseVersionName = (releaseName, version) =>
  `${releaseName} ${version}`;

/**
 * @param {string} version
 * @returns {boolean} true for versions with no prerelease suffix
 */
export const isStableVersion = (version) => /^\d+\.\d+\.\d+$/.test(version);

const RELEASE_VERSION_PATTERN = new RegExp(
  `^(?:${Object.values(RELEASE_NAMES)
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")}) \\d+\\.\\d+\\.\\d+$`,
);

/**
 * @param {string} versionName a Jira fix version name
 * @returns {boolean} true for release versions such as "Alloy Web SDK 2.38.0"
 */
export const isReleaseVersionName = (versionName) =>
  RELEASE_VERSION_PATTERN.test(versionName);

/**
 * Why a ticket is locked (ADR 0004), or null when it isn't.
 * @param {{ status: string, fixVersions: string[] }} ticket
 * @returns {string | null}
 */
export const lockReason = (ticket) => {
  const releaseVersion = ticket.fixVersions.find(isReleaseVersionName);
  if (releaseVersion) return `it was released in ${releaseVersion}`;
  if (ticket.status === STATUS.CLOSED) return "it is Closed";
  return null;
};

/**
 * Package names in a changeset file's frontmatter.
 * @param {string} markdown
 * @returns {string[]}
 */
export const parseChangesetPackages = (markdown) => {
  const match = markdown.match(/^\s*---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return [];
  return match[1]
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*["']?([^"':\s]+)["']?\s*:/))
    .filter((m) => m !== null)
    .map((m) => /** @type {RegExpMatchArray} */ (m)[1]);
};

/**
 * @typedef {{ name: string, dependencies: string[] }} WorkspacePackage
 */

/**
 * Reads the workspace packages and the workspace packages each depends on.
 * @param {string} rootDir
 * @returns {WorkspacePackage[]}
 */
export const readWorkspacePackages = (rootDir) => {
  const manifests = ["packages", "sandboxes"].flatMap((dir) => {
    const full = path.join(rootDir, dir);
    if (!fs.existsSync(full)) return [];
    return fs
      .readdirSync(full, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(full, entry.name, "package.json"))
      .filter((file) => fs.existsSync(file))
      .map((file) => JSON.parse(fs.readFileSync(file, "utf8")));
  });
  const names = new Set(manifests.map((manifest) => manifest.name));
  return manifests.map((manifest) => ({
    name: manifest.name,
    dependencies: Object.keys({
      ...manifest.dependencies,
      ...manifest.peerDependencies,
      ...manifest.devDependencies,
    }).filter((dependency) => names.has(dependency)),
  }));
};

/**
 * Affected packages: the named packages plus every package that depends on
 * one of them, directly or indirectly.
 * @param {string[]} named
 * @param {WorkspacePackage[]} packages
 * @returns {string[]}
 */
export const affectedPackages = (named, packages) => {
  const affected = new Set(named);
  let grew = true;
  while (grew) {
    grew = false;
    for (const pkg of packages) {
      if (
        !affected.has(pkg.name) &&
        pkg.dependencies.some((dependency) => affected.has(dependency))
      ) {
        affected.add(pkg.name);
        grew = true;
      }
    }
  }
  return [...affected];
};

/**
 * @param {string[]} packageNames
 * @returns {string[]} release names, in RELEASE_NAMES order
 */
export const releaseNamesFor = (packageNames) =>
  Object.entries(RELEASE_NAMES)
    .filter(([pkg]) => packageNames.includes(pkg))
    .map(([, releaseName]) => releaseName);
