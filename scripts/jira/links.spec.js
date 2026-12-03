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
  parseIssueDescription,
  parsePullRequestDescription,
  projectOf,
  stripNonText,
} from "./links.js";

const options = { repository: "adobe/alloy", jiraHost: "jira.corp.adobe.com" };
const parse = (body) => parsePullRequestDescription(body, options);
const url = (key) => `https://jira.corp.adobe.com/browse/${key}`;

describe("parsePullRequestDescription", () => {
  it.each([
    "close",
    "closes",
    "closed",
    "fix",
    "fixes",
    "fixed",
    "resolve",
    "resolves",
    "resolved",
    "FIXES",
    "Resolves",
  ])("links a ticket after the %s keyword", (keyword) => {
    expect(parse(`${keyword} ${url("PDCL-1")}`).tickets).toEqual(["PDCL-1"]);
  });

  it("accepts a colon after the keyword", () => {
    expect(parse(`Fixes: ${url("PDCL-1")}`).tickets).toEqual(["PDCL-1"]);
    expect(parse(`Fixes : ${url("PDCL-1")}`).tickets).toEqual(["PDCL-1"]);
  });

  it("accepts markdown and angle-bracket links", () => {
    expect(parse(`Fixes [PDCL-1](${url("PDCL-1")})`).tickets).toEqual([
      "PDCL-1",
    ]);
    expect(parse(`Fixes [the bug](<${url("PDCL-2")}>)`).tickets).toEqual([
      "PDCL-2",
    ]);
    expect(parse(`Fixes <${url("PDCL-3")}>`).tickets).toEqual(["PDCL-3"]);
  });

  it("ignores query strings and fragments on the link", () => {
    expect(
      parse(`Fixes ${url("PDCL-1")}?focusedCommentId=5#comment-5`).tickets,
    ).toEqual(["PDCL-1"]);
  });

  it("needs a keyword per ticket, like GitHub", () => {
    const result = parse(`Fixes ${url("PDCL-1")} and ${url("PDCL-2")}`);
    expect(result.tickets).toEqual(["PDCL-1"]);
    expect(result.mentioned).toEqual(["PDCL-2"]);
  });

  it("links several tickets and removes duplicates", () => {
    expect(
      parse(
        `Fixes ${url("PDCL-1")}, fixes ${url("PDCL-2")}\nCloses ${url("PDCL-1")}`,
      ).tickets,
    ).toEqual(["PDCL-1", "PDCL-2"]);
  });

  it("reports Jira links without a keyword as mentioned", () => {
    const result = parse(`Docs: [PDCL-9](${url("PDCL-9")})`);
    expect(result.tickets).toEqual([]);
    expect(result.mentioned).toEqual(["PDCL-9"]);
  });

  it("ignores bare keys, other hosts, and keywords inside words", () => {
    expect(
      parse(
        [
          "Fixes PDCL-1",
          "Fixes https://jira.example.com/browse/PDCL-2",
          `prefixes ${url("PDCL-3")}`,
          `fix-up ${url("PDCL-4")}`,
        ].join("\n"),
      ).tickets,
    ).toEqual([]);
  });

  it("ignores HTML comments and code", () => {
    const body = [
      `<!-- Fixes ${url("PDCL-1")} -->`,
      "```",
      `Fixes ${url("PDCL-2")}`,
      "```",
      `\`Fixes ${url("PDCL-3")}\``,
      `Fixes ${url("PDCL-4")}`,
    ].join("\n");
    expect(parse(body).tickets).toEqual(["PDCL-4"]);
    expect(parse(body).mentioned).toEqual([]);
  });

  it("uppercases keys", () => {
    expect(parse(`fixes ${url("pdcl-7")}`).tickets).toEqual(["PDCL-7"]);
  });

  it("finds linked issues in this repository", () => {
    expect(
      parse(
        [
          "Fixes #12",
          "closes adobe/alloy#13",
          "Resolves https://github.com/adobe/alloy/issues/14",
          "Fixes other/repo#15",
          "See #16",
        ].join("\n"),
      ).issues,
    ).toEqual([12, 13, 14]);
  });

  it("handles an empty description", () => {
    expect(parse(null)).toEqual({ tickets: [], issues: [], mentioned: [] });
  });
});

describe("parseIssueDescription", () => {
  it("returns every Jira link, with or without a keyword", () => {
    expect(
      parseIssueDescription(
        `Tracked in ${url("PDCL-1")}. Also [PDCL-2](${url("PDCL-2")}).`,
        { jiraHost: "jira.corp.adobe.com" },
      ),
    ).toEqual(["PDCL-1", "PDCL-2"]);
  });
});

describe("stripNonText", () => {
  it("drops an unterminated HTML comment", () => {
    expect(stripNonText("a <!-- b")).toBe("a  ");
  });
});

describe("projectOf", () => {
  it("returns the project key", () => {
    expect(projectOf("PDCL-123")).toBe("PDCL");
  });
});
