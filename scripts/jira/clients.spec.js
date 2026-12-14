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

import { describe, expect, it, vi } from "vitest";
import { JiraError, createJiraClient } from "./jiraClient.js";
import { createGithubClient } from "./githubClient.js";

const respond = (status, body, headers = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers,
  });

describe("createJiraClient", () => {
  const client = (fetchImpl, options = {}) =>
    createJiraClient({
      baseUrl: "https://jira.example.com",
      token: "secret",
      fetchImpl,
      log: () => {},
      ...options,
    });

  it("reads a ticket", async () => {
    const fetchImpl = vi.fn(async () =>
      respond(200, {
        key: "PDCL-1",
        fields: {
          project: { key: "PDCL" },
          issuetype: { name: "Bug" },
          status: { name: "Review" },
          fixVersions: [{ name: "Alloy Web SDK Next" }],
        },
      }),
    );
    expect(await client(fetchImpl).getTicket("PDCL-1")).toEqual({
      key: "PDCL-1",
      project: "PDCL",
      issueType: "Bug",
      status: "Review",
      fixVersions: ["Alloy Web SDK Next"],
    });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(
      "https://jira.example.com/rest/api/2/issue/PDCL-1?fields=status,fixVersions,issuetype,project",
    );
    expect(init.headers.Authorization).toBe("Bearer secret");
    expect(init.redirect).toBe("manual");
  });

  it("returns null for a missing ticket", async () => {
    expect(
      await client(async () => respond(404, {})).getTicket("PDCL-404"),
    ).toBeNull();
  });

  it("reports a sign-in redirect as Jira being unreachable", async () => {
    await expect(
      client(async () => new Response(null, { status: 302 })).getTicket(
        "PDCL-1",
      ),
    ).rejects.toThrow(JiraError);
  });

  it("reports network errors as Jira being unreachable", async () => {
    await expect(
      client(async () => {
        throw new TypeError("fetch failed");
      }).getTicket("PDCL-1"),
    ).rejects.toThrow("Jira can't be reached");
  });

  it("throws on failed writes", async () => {
    await expect(
      client(async () =>
        respond(400, { errors: { resolution: "required" } }),
      ).transition("PDCL-1", "41"),
    ).rejects.toThrow("failed: 400");
  });

  it("sends no writes in dry-run mode", async () => {
    const fetchImpl = vi.fn(async () => respond(200, []));
    const jira = client(fetchImpl, { dryRun: true });
    await jira.transition("PDCL-1", "41", { resolution: { name: "Fixed" } });
    await jira.updateFixVersions("PDCL-1", { add: ["A"] });
    const version = await jira.createVersion("PDCL", "Alloy Core Next");
    expect(fetchImpl.mock.calls.map(([, init]) => init.method)).toEqual([
      "GET",
    ]);
    expect(version).toMatchObject({ name: "Alloy Core Next" });
    expect(await jira.getVersions("PDCL")).toContainEqual(version);
  });
});

describe("createGithubClient", () => {
  it("follows pagination links", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        respond(200, [{ id: 1 }], {
          link: '<https://api.github.com/next-page>; rel="next"',
        }),
      )
      .mockResolvedValueOnce(respond(200, [{ id: 2 }]));
    const github = createGithubClient({
      token: "t",
      repository: "adobe/alloy",
      fetchImpl,
    });
    expect(await github.listPullFiles(5)).toEqual([{ id: 1 }, { id: 2 }]);
    expect(fetchImpl.mock.calls[0][0]).toBe(
      "https://api.github.com/repos/adobe/alloy/pulls/5/files?per_page=100",
    );
    expect(fetchImpl.mock.calls[1][0]).toBe("https://api.github.com/next-page");
  });

  it("reads a user's permission, and treats an unknown user as none", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(respond(200, { permission: "write" }))
      .mockResolvedValueOnce(respond(404, {}));
    const github = createGithubClient({
      token: "t",
      repository: "adobe/alloy",
      fetchImpl,
    });
    expect(await github.getPermission("maintainer")).toBe("write");
    expect(await github.getPermission("ghost")).toBe("none");
    expect(fetchImpl.mock.calls[0][0]).toBe(
      "https://api.github.com/repos/adobe/alloy/collaborators/maintainer/permission",
    );
  });

  it("posts a completed check run", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(respond(201, {}));
    const github = createGithubClient({
      token: "t",
      repository: "adobe/alloy",
      fetchImpl,
    });
    await github.createCheckRun({
      name: "Ticket check",
      headSha: "sha",
      conclusion: "success",
      title: "Linked to PDCL-1",
      summary: "",
    });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://api.github.com/repos/adobe/alloy/check-runs");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toMatchObject({
      name: "Ticket check",
      head_sha: "sha",
      status: "completed",
      conclusion: "success",
      output: { title: "Linked to PDCL-1" },
    });
  });

  it("decodes file contents and returns null when missing", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        respond(200, { content: Buffer.from("hello").toString("base64") }),
      )
      .mockResolvedValueOnce(respond(404, {}));
    const github = createGithubClient({
      token: "t",
      repository: "adobe/alloy",
      fetchImpl,
    });
    expect(await github.getFileContent(".changeset/a.md", "sha")).toBe("hello");
    expect(await github.getFileContent(".changeset/b.md", "sha")).toBeNull();
    expect(fetchImpl.mock.calls[0][0]).toBe(
      "https://api.github.com/repos/adobe/alloy/contents/.changeset/a.md?ref=sha",
    );
  });
});
