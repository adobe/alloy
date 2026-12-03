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
import { planEvent, toPositiveInteger } from "./sync.js";

const noFile = () => {
  throw new Error("no file");
};

describe("planEvent", () => {
  it("syncs the PR recorded by the PR event workflow", () => {
    expect(
      planEvent({
        eventName: "workflow_run",
        payload: { workflow_run: { name: "Jira Sync PR Event" } },
        readPrFile: () => "1607\n",
      }),
    ).toEqual({ command: "pr", number: 1607 });
  });

  it("rejects a PR number that isn't a positive integer", () => {
    expect(() =>
      planEvent({
        eventName: "workflow_run",
        payload: { workflow_run: { name: "Jira Sync PR Event" } },
        readPrFile: () => "1; rm -rf /",
      }),
    ).toThrow("positive integer");
  });

  it("syncs releases after Version and Publish on main", () => {
    expect(
      planEvent({
        eventName: "workflow_run",
        payload: {
          workflow_run: {
            name: "Version and Publish",
            head_branch: "main",
            head_sha: "abc",
          },
        },
        readPrFile: noFile,
      }),
    ).toEqual({ command: "release-since", sha: "abc" });
    expect(
      planEvent({
        eventName: "workflow_run",
        payload: {
          workflow_run: {
            name: "Version and Publish",
            head_branch: "other",
            head_sha: "abc",
          },
        },
        readPrFile: noFile,
      }).command,
    ).toBe("none");
  });

  it("syncs PRs linking an issue whose description changed", () => {
    const issueEvent = (payload) =>
      planEvent({ eventName: "issues", payload, readPrFile: noFile });
    expect(
      issueEvent({
        action: "edited",
        changes: { body: { from: "x" } },
        issue: { number: 7 },
      }),
    ).toEqual({ command: "issue", number: 7 });
    expect(
      issueEvent({
        action: "edited",
        changes: { title: { from: "x" } },
        issue: { number: 7 },
      }).command,
    ).toBe("none");
    expect(
      issueEvent({
        action: "edited",
        changes: { body: { from: "x" } },
        issue: { number: 7, pull_request: {} },
      }).command,
    ).toBe("none");
  });

  it("handles manual runs", () => {
    const dispatch = (inputs) =>
      planEvent({
        eventName: "workflow_dispatch",
        payload: { inputs },
        readPrFile: noFile,
      });
    expect(dispatch({ pr: "12" })).toEqual({ command: "pr", number: 12 });
    expect(dispatch({ release_tag: "@adobe/alloy@2.38.0" })).toEqual({
      command: "release-tag",
      tag: "@adobe/alloy@2.38.0",
    });
    expect(dispatch({}).command).toBe("none");
  });

  it("ignores other events", () => {
    expect(
      planEvent({ eventName: "push", payload: {}, readPrFile: noFile }).command,
    ).toBe("none");
  });
});

describe("toPositiveInteger", () => {
  it("parses positive integers only", () => {
    expect(toPositiveInteger(" 42 ", "x")).toBe(42);
    expect(() => toPositiveInteger("0", "x")).toThrow();
    expect(() => toPositiveInteger("-1", "x")).toThrow();
    expect(() => toPositiveInteger(undefined, "x")).toThrow();
  });
});
