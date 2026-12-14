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
  collectTicketReferences,
  createWriteAccessCheck,
} from "./references.js";
import {
  createFakeGithub,
  jiraUrl,
  makeComment,
  makePull,
} from "./testFakes.js";

const forkPull = (overrides = {}) =>
  makePull({
    user: { login: "outsider" },
    head: { sha: "head-sha", repo: { full_name: "outsider/alloy" } },
    ...overrides,
  });

const collect = async (pr, { comments = [], permissions = {} } = {}) => {
  const warnings = [];
  const github = createFakeGithub({
    comments: { 100: comments },
    permissions,
  });
  const references = await collectTicketReferences(pr, {
    github,
    canWrite: createWriteAccessCheck(github, (w) => warnings.push(w)),
    repository: "adobe/alloy",
    jiraHost: "jira.corp.adobe.com",
  });
  return { ...references, warnings, github };
};

describe("collectTicketReferences", () => {
  it("counts the description of a PR from a branch in this repository", async () => {
    const result = await collect(
      makePull({
        body: `Fixes ${jiraUrl("PDCL-1")}\nSee ${jiraUrl("OTHER-2")}`,
      }),
    );
    expect(result).toMatchObject({
      linked: ["PDCL-1"],
      mentioned: ["OTHER-2"],
      descriptionTrusted: true,
      ignoredLinked: [],
    });
    expect(result.github.permissionLookups).toEqual([]);
  });

  it("ignores the description of a fork PR by someone without write access", async () => {
    const result = await collect(
      forkPull({
        body: `Fixes ${jiraUrl("PDCL-1")}\nSee ${jiraUrl("PDCL-2")}`,
      }),
      { permissions: { outsider: "read" } },
    );
    expect(result).toMatchObject({
      linked: [],
      mentioned: [],
      descriptionTrusted: false,
      ignoredLinked: ["PDCL-1"],
    });
  });

  it("counts the description of a fork PR by someone with write access", async () => {
    const result = await collect(
      forkPull({ body: `Fixes ${jiraUrl("PDCL-1")}` }),
      { permissions: { outsider: "write" } },
    );
    expect(result.linked).toEqual(["PDCL-1"]);
  });

  it("counts comments by people with write access only", async () => {
    const result = await collect(
      forkPull({ body: `Fixes ${jiraUrl("PDCL-9")}` }),
      {
        comments: [
          makeComment("maintainer", `Fixes ${jiraUrl("PDCL-1")}`),
          makeComment("admin", `Related: ${jiraUrl("PDCL-2")}`),
          makeComment("outsider", `Fixes ${jiraUrl("PDCL-3")}`),
          makeComment("reader", `Fixes ${jiraUrl("PDCL-4")}`),
          makeComment("someone[bot]", `Fixes ${jiraUrl("PDCL-5")}`, {
            user: { login: "someone[bot]", type: "Bot" },
          }),
          makeComment("maintainer", "Looks good"),
        ],
        permissions: { maintainer: "write", admin: "admin", reader: "read" },
      },
    );
    expect(result).toMatchObject({
      linked: ["PDCL-1"],
      mentioned: ["PDCL-2"],
      ignoredLinked: ["PDCL-9"],
    });
    // Comments without Jira links, and bots, aren't looked up; each user once.
    expect(result.github.permissionLookups).toEqual([
      "outsider",
      "maintainer",
      "admin",
      "reader",
    ]);
  });

  it("treats a ticket both linked and mentioned as linked", async () => {
    const result = await collect(
      makePull({ body: `See ${jiraUrl("PDCL-1")}` }),
      {
        comments: [makeComment("maintainer", `Fixes ${jiraUrl("PDCL-1")}`)],
        permissions: { maintainer: "write" },
      },
    );
    expect(result).toMatchObject({ linked: ["PDCL-1"], mentioned: [] });
  });

  it("treats a failed permission lookup as no write access, with a warning", async () => {
    const result = await collect(makePull(), {
      comments: [makeComment("maintainer", `Fixes ${jiraUrl("PDCL-1")}`)],
      permissions: { maintainer: new Error("GitHub GET … failed: 403") },
    });
    expect(result.linked).toEqual([]);
    expect(result.warnings).toEqual([
      "Couldn't check whether maintainer has write access, so their text was ignored: GitHub GET … failed: 403",
    ]);
  });
});
