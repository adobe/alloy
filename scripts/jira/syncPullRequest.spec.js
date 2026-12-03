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
import { readCommentState } from "./comment.js";
import { isTrustedPullRequest, syncPullRequest } from "./syncPullRequest.js";
import {
  createFakeGithub,
  createFakeJira,
  createTestContext,
  jiraUrl,
  makePull,
} from "./testFakes.js";

const PR_URL = "https://github.com/adobe/alloy/pull/100";

const setup = ({
  pulls,
  tickets,
  issues,
  files,
  contents,
  comments,
  versions,
}) => {
  const github = createFakeGithub({ pulls, issues, files, contents, comments });
  const jira = createFakeJira({ tickets, versions });
  const context = createTestContext({ github, jira });
  return { github, jira, context };
};

const prLinkTo = (number, { resolved = false } = {}) => ({
  globalId: `https://github.com/adobe/alloy/pull/${number}`,
  object: {
    url: `https://github.com/adobe/alloy/pull/${number}`,
    title: `adobe/alloy#${number}: Added a thing`,
    status: { resolved },
  },
});

describe("syncPullRequest", () => {
  it("links an open PR's ticket and moves it to Review", async () => {
    const { github, jira, context } = setup({
      pulls: [makePull({ body: `Fixes ${jiraUrl("PDCL-1")}` })],
      tickets: [{ key: "PDCL-1", status: "New" }],
    });

    const check = await syncPullRequest(100, context);

    const ticket = jira.ticket("PDCL-1");
    expect(ticket.status).toBe("Review");
    expect(ticket.links).toEqual([
      expect.objectContaining({
        globalId: PR_URL,
        object: expect.objectContaining({
          url: PR_URL,
          title: "adobe/alloy#100: Added a thing",
          status: { resolved: false },
        }),
      }),
    ]);
    expect(check).toEqual({
      conclusion: "success",
      title: "Linked to PDCL-1",
    });
    expect(github.checks[0]).toMatchObject({
      name: "Ticket check",
      headSha: "head-sha",
      conclusion: "success",
    });
    const [comment] = github.comments(100);
    expect(comment.body).toContain("| Review |");
    expect(readCommentState(comment.body)).toEqual({ linked: ["PDCL-1"] });
    expect(context.changeLog.changes.map((c) => c.change)).toEqual([
      "PR link",
      "status",
      "status",
    ]);
  });

  it("moves a draft PR's ticket to In Progress", async () => {
    const { jira, context } = setup({
      pulls: [makePull({ draft: true, body: `Fixes ${jiraUrl("PDCL-1")}` })],
      tickets: [{ key: "PDCL-1", status: "Review" }],
    });
    await syncPullRequest(100, context);
    expect(jira.ticket("PDCL-1").status).toBe("In Progress");
  });

  it("moves a Bug to In Progress, since Bugs have no Review", async () => {
    const { jira, context } = setup({
      pulls: [makePull({ body: `Fixes ${jiraUrl("PDCL-1")}` })],
      tickets: [{ key: "PDCL-1", issueType: "Bug", status: "New" }],
    });
    await syncPullRequest(100, context);
    expect(jira.ticket("PDCL-1").status).toBe("In Progress");
  });

  it("adds next versions and moves to Verification when the PR lands", async () => {
    const { jira, context } = setup({
      pulls: [
        makePull({
          state: "closed",
          merged_at: "2026-12-03T00:00:00Z",
          merge_commit_sha: "merge-sha",
          body: `Fixes ${jiraUrl("PDCL-1")}`,
        }),
      ],
      files: { 100: [{ filename: ".changeset/a.md", status: "added" }] },
      contents: {
        "merge-sha:.changeset/a.md":
          '---\n"@adobe/alloy": minor\n---\n\nAdded.',
      },
      tickets: [{ key: "PDCL-1", status: "Review", fixVersions: ["AEP27.1"] }],
      versions: [{ project: "PDCL", name: "Alloy Web SDK Next" }],
    });

    await syncPullRequest(100, context);

    const ticket = jira.ticket("PDCL-1");
    expect(ticket.status).toBe("Verification");
    expect(ticket.resolution).toBe("Fixed");
    expect(ticket.fixVersions).toEqual([
      "AEP27.1",
      "Alloy Web SDK Next",
      "Alloy Web SDK Extension Next",
    ]);
    expect(
      jira.writes.filter((w) => w.type === "createVersion").map((w) => w.name),
    ).toEqual(["Alloy Web SDK Extension Next"]);
  });

  it("keeps Verification when another landed PR is linked and this one is abandoned", async () => {
    const { jira, context } = setup({
      pulls: [
        makePull({ state: "closed", body: `Fixes ${jiraUrl("PDCL-1")}` }),
        makePull({
          number: 101,
          state: "closed",
          merged_at: "2026-12-01T00:00:00Z",
        }),
      ],
      tickets: [
        { key: "PDCL-1", status: "Verification", links: [prLinkTo(101)] },
      ],
    });

    await syncPullRequest(100, context);

    const ticket = jira.ticket("PDCL-1");
    expect(ticket.status).toBe("Verification");
    expect(
      ticket.links.find((l) => l.globalId === PR_URL).object.status,
    ).toEqual({ resolved: true });
  });

  it("moves to In Progress when every PR is abandoned", async () => {
    const { jira, context } = setup({
      pulls: [
        makePull({ state: "closed", body: `Fixes ${jiraUrl("PDCL-1")}` }),
      ],
      tickets: [{ key: "PDCL-1", status: "Review", links: [prLinkTo(100)] }],
    });
    await syncPullRequest(100, context);
    expect(jira.ticket("PDCL-1").status).toBe("In Progress");
  });

  it("moves a Verification ticket back to Review for a new open PR", async () => {
    const { jira, context } = setup({
      pulls: [
        makePull({ body: `Fixes ${jiraUrl("PDCL-1")}` }),
        makePull({ number: 101, state: "closed", merged_at: "x" }),
      ],
      tickets: [
        { key: "PDCL-1", status: "Verification", links: [prLinkTo(101)] },
      ],
    });
    await syncPullRequest(100, context);
    expect(jira.ticket("PDCL-1").status).toBe("Review");
  });

  it("doesn't change locked tickets and fails the check if none are usable", async () => {
    const { github, jira, context } = setup({
      pulls: [
        makePull({
          body: `Fixes ${jiraUrl("PDCL-1")}\nFixes ${jiraUrl("PDCL-2")}`,
        }),
      ],
      tickets: [
        {
          key: "PDCL-1",
          status: "Verification",
          fixVersions: ["Alloy Web SDK 2.37.1"],
        },
        { key: "PDCL-2", status: "Closed" },
      ],
    });

    const check = await syncPullRequest(100, context);

    expect(jira.writes).toEqual([]);
    expect(check.conclusion).toBe("failure");
    const [comment] = github.comments(100);
    expect(comment.body).toContain(
      "PDCL-1 is locked because it was released in Alloy Web SDK 2.37.1",
    );
    expect(comment.body).toContain("PDCL-2 is locked because it is Closed");
  });

  it("passes the check when at least one linked ticket is usable", async () => {
    const { context } = setup({
      pulls: [
        makePull({
          body: `Fixes ${jiraUrl("PDCL-1")}\nFixes ${jiraUrl("PDCL-2")}`,
        }),
      ],
      tickets: [
        { key: "PDCL-1", status: "Closed" },
        { key: "PDCL-2", status: "New" },
      ],
    });
    expect((await syncPullRequest(100, context)).conclusion).toBe("success");
  });

  it("fails the check without a linked ticket and posts no comment", async () => {
    const { github, context } = setup({
      pulls: [makePull({ body: "No ticket here." })],
    });
    const check = await syncPullRequest(100, context);
    expect(check.conclusion).toBe("failure");
    expect(github.checks[0].summary).toContain(
      "Fixes https://jira.corp.adobe.com/browse/PDCL-12345",
    );
    expect(github.comments(100)).toEqual([]);
  });

  it("warns about missing tickets and mentioned tickets", async () => {
    const { github, context } = setup({
      pulls: [
        makePull({
          body: `Fixes ${jiraUrl("PDCL-404")}\nSee ${jiraUrl("PDCL-2")}`,
        }),
      ],
      tickets: [{ key: "PDCL-2" }],
    });
    const check = await syncPullRequest(100, context);
    expect(check.conclusion).toBe("failure");
    const [comment] = github.comments(100);
    expect(comment.body).toContain(
      "PDCL-404 doesn't exist, or Jira Sync can't read it.",
    );
    expect(comment.body).toContain(
      "PDCL-2 is mentioned without a closing keyword",
    );
  });

  it("links tickets through a linked issue", async () => {
    const { jira, context } = setup({
      pulls: [makePull({ body: "Fixes #7" })],
      issues: [{ number: 7, body: `Tracked in ${jiraUrl("PDCL-1")}` }],
      tickets: [{ key: "PDCL-1", status: "New" }],
    });
    const check = await syncPullRequest(100, context);
    expect(check.conclusion).toBe("success");
    expect(jira.ticket("PDCL-1").status).toBe("Review");
  });

  it("makes no Jira changes for an open fork PR, but still checks", async () => {
    const { github, jira, context } = setup({
      pulls: [
        makePull({
          head: { sha: "head-sha", repo: { full_name: "someone/alloy" } },
          author_association: "CONTRIBUTOR",
          body: `Fixes ${jiraUrl("PDCL-1")}`,
        }),
      ],
      tickets: [{ key: "PDCL-1", status: "New" }],
    });
    const check = await syncPullRequest(100, context);
    expect(jira.writes).toEqual([]);
    expect(check.conclusion).toBe("success");
    expect(github.comments(100)[0].body).toContain(
      "Jira Sync will update these tickets when it lands",
    );
  });

  it("updates a fork PR's tickets once it lands", async () => {
    const { jira, context } = setup({
      pulls: [
        makePull({
          state: "closed",
          merged_at: "x",
          merge_commit_sha: "merge-sha",
          head: { sha: "head-sha", repo: { full_name: "someone/alloy" } },
          author_association: "CONTRIBUTOR",
          body: `Fixes ${jiraUrl("PDCL-1")}`,
        }),
      ],
      tickets: [{ key: "PDCL-1", status: "New" }],
    });
    await syncPullRequest(100, context);
    expect(jira.ticket("PDCL-1").status).toBe("Verification");
  });

  it("removes the PR link from a ticket that is no longer linked", async () => {
    const state =
      '<!-- jira-sync -->\n<!-- jira-sync-state {"linked":["PDCL-1"]} -->';
    const { github, jira, context } = setup({
      pulls: [
        makePull({ body: `Fixes ${jiraUrl("PDCL-2")}` }),
        makePull({ number: 101, state: "closed", merged_at: "x" }),
      ],
      comments: {
        100: [{ id: 50, body: state, user: { login: "github-actions[bot]" } }],
      },
      tickets: [
        {
          key: "PDCL-1",
          status: "Review",
          links: [prLinkTo(100), prLinkTo(101)],
        },
        { key: "PDCL-2", status: "New" },
      ],
    });

    await syncPullRequest(100, context);

    const unlinked = jira.ticket("PDCL-1");
    expect(unlinked.links.map((l) => l.globalId)).toEqual([
      "https://github.com/adobe/alloy/pull/101",
    ]);
    expect(unlinked.status).toBe("Verification");
    expect(readCommentState(github.comments(100)[0].body)).toEqual({
      linked: ["PDCL-2"],
    });
  });

  it("ignores state in comments by anyone but the bot", async () => {
    const { jira, context } = setup({
      pulls: [makePull({ body: "" })],
      comments: {
        100: [
          {
            id: 50,
            body: '<!-- jira-sync -->\n<!-- jira-sync-state {"linked":["PDCL-1"]} -->',
            user: { login: "mallory" },
          },
        ],
      },
      tickets: [{ key: "PDCL-1", status: "Review", links: [prLinkTo(100)] }],
    });
    await syncPullRequest(100, context);
    expect(jira.writes).toEqual([]);
  });

  it("only adds PR links for tickets outside managed projects", async () => {
    const { jira, context } = setup({
      pulls: [makePull({ body: `Fixes ${jiraUrl("PLATIR-1")}` })],
      tickets: [{ key: "PLATIR-1", status: "New" }],
    });
    await syncPullRequest(100, context);
    expect(jira.writes.map((w) => w.type)).toEqual(["upsertRemoteLink"]);
    expect(jira.ticket("PLATIR-1").status).toBe("New");
  });

  it("warns when there is no path to the target status", async () => {
    const { github, context } = setup({
      pulls: [makePull({ body: `Fixes ${jiraUrl("PDCL-1")}` })],
      tickets: [{ key: "PDCL-1", status: "Planning" }],
    });
    await syncPullRequest(100, context);
    expect(github.comments(100)[0].body).toContain(
      "PDCL-1 can't move from Planning to Review. Move it by hand.",
    );
  });

  it("writes nothing when everything is already in sync", async () => {
    const { github, jira, context } = setup({
      pulls: [makePull({ body: `Fixes ${jiraUrl("PDCL-1")}` })],
      tickets: [{ key: "PDCL-1", status: "Review", links: [prLinkTo(100)] }],
    });
    await syncPullRequest(100, context);
    await syncPullRequest(100, context);
    expect(jira.writes).toEqual([]);
    expect(github.comments(100)).toHaveLength(1);
  });

  it("skips the check for Dependabot PRs", async () => {
    const { github, context } = setup({
      pulls: [makePull({ user: { login: "dependabot[bot]" } })],
    });
    const check = await syncPullRequest(100, context);
    expect(check.conclusion).toBe("skipped");
    expect(github.checks).toHaveLength(1);
  });

  it("fails the check and rethrows when Jira can't be reached", async () => {
    const { github, jira, context } = setup({
      pulls: [makePull({ body: `Fixes ${jiraUrl("PDCL-1")}` })],
    });
    jira.getTicket = async () => {
      throw new Error("Jira can't be reached");
    };
    await expect(syncPullRequest(100, context)).rejects.toThrow(
      "Jira can't be reached",
    );
    expect(github.checks[0]).toMatchObject({
      conclusion: "failure",
      title: "Jira Sync failed",
    });
  });

  it("posts no check for closed PRs", async () => {
    const { github, context } = setup({
      pulls: [makePull({ state: "closed", body: "" })],
    });
    expect(await syncPullRequest(100, context)).toBeNull();
    expect(github.checks).toEqual([]);
  });
});

describe("isTrustedPullRequest", () => {
  it("trusts branches in this repository and members", () => {
    expect(isTrustedPullRequest(makePull(), "adobe/alloy")).toBe(true);
    expect(
      isTrustedPullRequest(
        makePull({
          head: { repo: { full_name: "x/alloy" } },
          author_association: "COLLABORATOR",
        }),
        "adobe/alloy",
      ),
    ).toBe(true);
    expect(
      isTrustedPullRequest(
        makePull({
          head: { repo: { full_name: "x/alloy" } },
          author_association: "CONTRIBUTOR",
        }),
        "adobe/alloy",
      ),
    ).toBe(false);
  });
});
