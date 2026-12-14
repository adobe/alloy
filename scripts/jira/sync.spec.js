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
import http from "http";
import os from "os";
import path from "path";
import { execFile } from "child_process";
import { fileURLToPath } from "url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { toPositiveInteger } from "./sync.js";
import { jiraUrl, makeComment, makePull } from "./testFakes.js";

const SYNC = path.join(path.dirname(fileURLToPath(import.meta.url)), "sync.js");

describe("sync.js", () => {
  let dir;
  let server;
  let github;

  beforeEach(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "jira-sync-"));
    github = { pull: null, comments: [], permissions: {}, checks: [] };
    // A fake GitHub API: the CLI runs in a child process.
    server = http.createServer((request, response) => {
      const url = new URL(request.url, "http://localhost");
      const send = (status, body) => {
        response.writeHead(status, { "Content-Type": "application/json" });
        response.end(JSON.stringify(body));
      };
      const permission = url.pathname.match(
        /^\/repos\/adobe\/alloy\/collaborators\/([^/]+)\/permission$/,
      );
      if (url.pathname === "/repos/adobe/alloy/pulls/100" && github.pull) {
        send(200, github.pull);
      } else if (url.pathname === "/repos/adobe/alloy/issues/100/comments") {
        send(200, github.comments);
      } else if (permission) {
        send(200, { permission: github.permissions[permission[1]] ?? "none" });
      } else if (
        url.pathname === "/repos/adobe/alloy/check-runs" &&
        request.method === "POST"
      ) {
        let body = "";
        request.on("data", (chunk) => {
          body += chunk;
        });
        request.on("end", () => {
          github.checks.push(JSON.parse(body));
          send(201, {});
        });
      } else {
        send(404, {});
      }
    });
    await new Promise((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => {
      server.close(resolve);
    });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const run = (args, env = {}) => {
    const { GITHUB_TOKEN, GH_TOKEN, JIRA_PAT, GITHUB_ACTIONS, ...rest } =
      process.env;
    return new Promise((resolve) => {
      execFile(
        process.execPath,
        [SYNC, ...args],
        {
          env: {
            ...rest,
            GITHUB_STEP_SUMMARY: path.join(dir, "summary.md"),
            GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`,
            GITHUB_TOKEN: "t",
            ...env,
          },
        },
        (error, stdout, stderr) =>
          resolve({ status: error ? error.code : 0, stdout, stderr }),
      );
    });
  };

  const out = () => path.join(dir, "out", "jira-changes.json");
  const readPlan = () =>
    fs.existsSync(out()) ? JSON.parse(fs.readFileSync(out(), "utf8")) : null;
  const writeJson = (name, value) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, JSON.stringify(value));
    return file;
  };

  it("plans a PR event from GitHub and posts Ticket check", async () => {
    github.pull = makePull({
      body: `Fixes ${jiraUrl("PDCL-1")}\nSee ${jiraUrl("OTHER-9")}`,
    });
    const record = writeJson("pr-event.json", { number: 100 });

    const result = await run([
      "plan",
      "pr-event",
      record,
      "--post-check",
      "--out",
      out(),
    ]);

    expect(result.status).toBe(0);
    expect(readPlan()).toEqual([
      {
        ticket: "PDCL-1",
        links: [
          { url: "https://github.com/adobe/alloy/pull/100", resolved: false },
        ],
        status: "Review",
      },
      {
        ticket: "OTHER-9",
        links: [
          { url: "https://github.com/adobe/alloy/pull/100", resolved: false },
        ],
      },
    ]);
    expect(github.checks).toEqual([
      expect.objectContaining({
        name: "Ticket check",
        head_sha: "head-sha",
        conclusion: "success",
        output: expect.objectContaining({ title: "Linked to PDCL-1" }),
      }),
    ]);
  });

  it("links a fork PR's tickets from a maintainer's comment only", async () => {
    github.pull = makePull({
      user: { login: "outsider" },
      head: { sha: "head-sha", repo: { full_name: "outsider/alloy" } },
      body: `Fixes ${jiraUrl("PDCL-8")}`,
    });
    github.comments = [makeComment("maintainer", `Fixes ${jiraUrl("PDCL-1")}`)];
    github.permissions = { maintainer: "write" };
    const event = writeJson("event.json", {
      action: "created",
      issue: { number: 100, pull_request: {} },
      comment: github.comments[0],
    });

    const result = await run(
      ["plan", "comment-event", "--post-check", "--out", out()],
      { GITHUB_EVENT_PATH: event },
    );

    expect(result.status).toBe(0);
    expect(readPlan().map((change) => change.ticket)).toEqual(["PDCL-1"]);
    expect(github.checks[0].conclusion).toBe("success");
  });

  it("does nothing for a comment by someone without write access", async () => {
    const event = writeJson("event.json", {
      action: "created",
      issue: { number: 100, pull_request: {} },
      comment: makeComment("outsider", `Fixes ${jiraUrl("PDCL-1")}`),
    });
    const result = await run(["plan", "comment-event", "--out", out()], {
      GITHUB_EVENT_PATH: event,
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(
      "Nothing to plan: outsider doesn't have write access to adobe/alloy.",
    );
    expect(readPlan()).toBeNull();
  });

  it("has nothing to apply when there is no plan", async () => {
    const result = await run(["apply", path.join(dir, "missing.json")]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("No Jira changes to apply");
  });

  it("rejects an invalid plan before touching Jira", async () => {
    const file = writeJson("jira-changes.json", [
      { ticket: "PDCL-1", status: "Done" },
    ]);
    const result = await run(["apply", file]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("The Jira change plan is invalid");
  });

  it("shows usage for unknown commands", async () => {
    const result = await run(["plan", "something"]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("Usage:");
  });
});

describe("toPositiveInteger", () => {
  it("parses positive integers only", () => {
    expect(toPositiveInteger(" 42 ", "x")).toBe(42);
    expect(() => toPositiveInteger("0", "x")).toThrow();
    expect(() => toPositiveInteger("-1", "x")).toThrow();
    expect(() => toPositiveInteger("1; rm -rf /", "x")).toThrow();
    expect(() => toPositiveInteger(undefined, "x")).toThrow();
  });
});
