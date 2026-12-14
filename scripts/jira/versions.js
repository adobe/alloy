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
 * Release names, fix versions, and affected packages.
 */

import fs from "fs";
import path from "path";
import { RELEASE_NAMES } from "./config.js";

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
 * Whether a ticket's fix versions already include a release version for a
 * release name. Such a ticket never gets that release name's next version
 * again (ADR 0004).
 * @param {string[]} fixVersions
 * @param {string} releaseName e.g. "Alloy Web SDK"
 * @returns {boolean}
 */
export const hasReleaseVersionFor = (fixVersions, releaseName) =>
  fixVersions.some(
    (name) =>
      isReleaseVersionName(name) &&
      name.slice(0, name.lastIndexOf(" ")) === releaseName,
  );

/**
 * @param {string} versionName e.g. "Alloy Web SDK Next"
 * @returns {string | null} the release name, e.g. "Alloy Web SDK", or null
 *   when it isn't a next version
 */
export const releaseNameOfNextVersion = (versionName) =>
  Object.values(RELEASE_NAMES).find(
    (releaseName) => nextVersionName(releaseName) === versionName,
  ) ?? null;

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
