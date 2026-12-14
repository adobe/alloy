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
 * One-time rollout step: renames the PDCL "Web SDK …" and "Web SDK Extension
 * …" versions to their release names ("Alloy Web SDK …"), so existing next
 * and release versions match what Jira Sync uses. Prints the plan by
 * default; pass --apply to rename.
 *
 *   JIRA_PAT=… node scripts/jira/renameReleaseVersions.js [--apply]
 */

import { parseArgs } from "node:util";
import { pathToFileURL } from "url";
import { JIRA_BASE_URL } from "./config.js";
import { createJiraClient } from "./jiraClient.js";

/**
 * @param {string} name
 * @returns {string | null} the new name, or null if the version isn't renamed
 */
export const renamedVersion = (name) =>
  /^Web SDK (?:Extension )?(?:Next|\d+\.\d+\.\d+)$/.test(name)
    ? `Alloy ${name}`
    : null;

const main = async () => {
  const { values } = parseArgs({
    options: { apply: { type: "boolean", default: false } },
  });
  const token = process.env.JIRA_PAT;
  if (!token) throw new Error("JIRA_PAT is not set.");
  const jira = createJiraClient({
    baseUrl: JIRA_BASE_URL,
    token,
    dryRun: !values.apply,
  });
  const versions = await jira.getVersions("PDCL");
  const names = new Set(versions.map((version) => version.name));
  for (const version of versions) {
    const name = renamedVersion(version.name);
    if (!name) continue;
    if (names.has(name)) {
      console.log(`skip: ${version.name} (${name} already exists)`);
      continue;
    }
    console.log(`${values.apply ? "" : "[plan] "}${version.name} → ${name}`);
    // eslint-disable-next-line no-await-in-loop -- one rename at a time
    await jira.updateVersion(version, { name });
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
