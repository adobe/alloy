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

/* eslint-disable no-await-in-loop -- plans are applied one after another, in a chosen order. */

import { describe, expect, it } from "vitest";
import { applyChanges, validateChanges } from "./applyChanges.js";
import { createApplyContext, createFakeJira } from "./testFakes.js";

const PR_URL = "https://github.com/adobe/alloy/pull/100";
const LINK = { url: PR_URL, resolved: false };

const setup = ({ tickets, versions } = {}) => {
  const jira = createFakeJira({ tickets, versions });
  return { jira, context: createApplyContext(jira) };
};

const linkTo = (number, { resolved = false } = {}) => ({
  globalId: `https://github.com/adobe/alloy/pull/${number}`,
  relationship: "pull request",
  object: expect.objectContaining({
    url: `https://github.com/adobe/alloy/pull/${number}`,
    title: `adobe/alloy#${number}`,
    status: { resolved },
  }),
});

describe("applyChanges", () => {
  it("links a ticket and moves it through its workflow", async () => {
    const { jira, context } = setup({
      tickets: [{ key: "PDCL-1", status: "New" }],
    });

    await applyChanges(
      [{ ticket: "PDCL-1", links: [LINK], status: "Review" }],
      context,
    );

    const ticket = jira.ticket("PDCL-1");
    expect(ticket.status).toBe("Review");
    expect(ticket.links).toEqual([linkTo(100)]);
    expect(context.changeLog.changes.map((c) => c.change)).toEqual([
      "PR link",
      "status",
      "status",
    ]);
  });

  it("adds next versions on landing, creating them when needed", async () => {
    const { jira, context } = setup({
      tickets: [{ key: "PDCL-1", status: "Review" }],
    });

    await applyChanges(
      [
        {
          ticket: "PDCL-1",
          links: [LINK],
          status: "Verification",
          addFixVersions: ["Alloy Web SDK Next"],
        },
      ],
      context,
    );

    expect(jira.ticket("PDCL-1")).toMatchObject({
      status: "Verification",
      resolution: "Fixed",
      fixVersions: ["Alloy Web SDK Next"],
    });
    expect(
      (await jira.getVersions("PDCL")).map(({ name, released }) => ({
        name,
        released,
      })),
    ).toEqual([{ name: "Alloy Web SDK Next", released: false }]);
  });

  it("uses the closest earlier status when the workflow lacks one", async () => {
    const { jira, context } = setup({
      tickets: [{ key: "PDCL-1", issueType: "Bug", status: "New" }],
    });
    await applyChanges([{ ticket: "PDCL-1", status: "Review" }], context);
    expect(jira.ticket("PDCL-1").status).toBe("In Progress");
  });

  it("only links tickets outside managed projects", async () => {
    const { jira, context } = setup({
      tickets: [{ key: "OTHER-1", status: "New" }],
    });
    await applyChanges(
      [
        {
          ticket: "OTHER-1",
          links: [LINK],
          status: "Verification",
          addFixVersions: ["Alloy Web SDK Next"],
        },
      ],
      context,
    );
    expect(jira.ticket("OTHER-1")).toMatchObject({
      status: "New",
      fixVersions: [],
    });
    expect(jira.ticket("OTHER-1").links).toHaveLength(1);
  });

  it("warns about missing tickets and carries on", async () => {
    const { jira, context } = setup({
      tickets: [{ key: "PDCL-2", status: "New" }],
    });
    await applyChanges(
      [
        { ticket: "PDCL-1", status: "Review" },
        { ticket: "PDCL-2", status: "In Progress" },
      ],
      context,
    );
    expect(context.changeLog.warnings).toEqual([
      "PDCL-1 doesn't exist, or Jira Sync can't read it.",
    ]);
    expect(jira.ticket("PDCL-2").status).toBe("In Progress");
  });

  describe("PR links", () => {
    it("are titled from the URL, and replace a title from an older plan", async () => {
      const { jira, context } = setup({
        tickets: [
          {
            key: "PDCL-1",
            status: "Review",
            links: [
              {
                globalId: PR_URL,
                object: { url: PR_URL, title: "adobe/alloy#100: Old title" },
              },
            ],
          },
        ],
      });
      await applyChanges([{ ticket: "PDCL-1", links: [LINK] }], context);
      expect(jira.ticket("PDCL-1").links).toEqual([linkTo(100)]);
    });

    it("stay struck through once they are", async () => {
      const { jira, context } = setup({
        tickets: [{ key: "PDCL-1", status: "Review" }],
      });
      await applyChanges(
        [
          { ticket: "PDCL-1", links: [{ url: PR_URL, resolved: true }] },
          { ticket: "PDCL-1", links: [LINK] },
        ],
        context,
      );
      expect(jira.ticket("PDCL-1").links).toEqual([
        linkTo(100, { resolved: true }),
      ]);
    });
  });

  describe("only moves tickets forward", () => {
    const move = async (from, to, issueType = "Story") => {
      const { jira, context } = setup({
        tickets: [{ key: "PDCL-1", status: from, issueType }],
      });
      await applyChanges(
        [{ ticket: "PDCL-1", links: [LINK], status: to }],
        context,
      );
      return { ticket: jira.ticket("PDCL-1"), context };
    };

    it("moves tickets forward", async () => {
      expect((await move("New", "Verification")).ticket.status).toBe(
        "Verification",
      );
      expect((await move("Ready", "In Progress")).ticket.status).toBe(
        "In Progress",
      );
      expect((await move("Blocked", "Review")).ticket.status).toBe("Review");
    });

    it("adds the PR link but keeps the status of a ticket that's further along", async () => {
      const { ticket } = await move("Verification", "Review");
      expect(ticket.status).toBe("Verification");
      expect(ticket.links).toHaveLength(1);
      expect((await move("Review", "In Progress")).ticket.status).toBe(
        "Review",
      );
      expect((await move("Blocked", "In Progress")).ticket.status).toBe(
        "Blocked",
      );
    });

    it("doesn't move a Bug in progress back from Review", async () => {
      // Bugs have no Review, so Review means In Progress for them.
      expect((await move("In Progress", "Review", "Bug")).ticket.status).toBe(
        "In Progress",
      );
    });

    it("warns when a PR links a Closed ticket", async () => {
      const { ticket, context } = await move("Closed", "Review");
      expect(ticket.status).toBe("Closed");
      expect(ticket.links).toHaveLength(1);
      expect(context.changeLog.warnings).toEqual([
        "PDCL-1 is Closed, so Jira Sync didn't move it. Open a new ticket for follow-up work.",
      ]);
    });
  });

  describe("a release plan", () => {
    const RELEASE = [
      {
        ticket: "PDCL-1",
        links: [{ url: PR_URL, resolved: true }],
        addFixVersions: ["Alloy Web SDK 2.38.0", "Alloy Core 1.5.0"],
        removeFixVersions: ["Alloy Web SDK Next", "Alloy Core Next"],
        status: "Closed",
      },
      {
        ticket: "PDCL-9",
        addFixVersions: ["Alloy Web SDK 2.38.0"],
        removeFixVersions: ["Alloy Web SDK Next"],
        status: "Closed",
      },
      {
        ticket: "PDCL-3",
        addFixVersions: ["Alloy Web SDK 2.38.0"],
        status: "Closed",
      },
      ...["Alloy Web SDK 2.38.0", "Alloy Core 1.5.0"].map((releaseVersion) => ({
        releaseVersion,
        project: "PDCL",
        releaseDate: "2026-12-10",
      })),
    ];

    const setupRelease = () =>
      setup({
        tickets: [
          {
            key: "PDCL-1",
            status: "Verification",
            fixVersions: ["Alloy Web SDK Next", "Alloy Core Next", "AEP27.1"],
            links: [
              {
                globalId: PR_URL,
                object: { url: PR_URL, title: "adobe/alloy#100" },
              },
            ],
          },
          // A next version for a package that didn't release.
          {
            key: "PDCL-9",
            status: "Verification",
            fixVersions: ["Alloy Web SDK Next", "Alloy Server SDK Next"],
          },
          // Released earlier, and released again by a follow-up PR.
          {
            key: "PDCL-3",
            status: "Closed",
            fixVersions: ["Alloy Web SDK 2.37.1"],
          },
        ],
        versions: [{ project: "PDCL", name: "Alloy Web SDK 2.38.0" }],
      });

    it("closes tickets, swaps next versions for release versions, and releases the versions", async () => {
      const { jira, context } = setupRelease();

      await applyChanges(RELEASE, context);

      expect(jira.ticket("PDCL-1")).toMatchObject({
        status: "Closed",
        resolution: "Fixed",
        fixVersions: ["AEP27.1", "Alloy Web SDK 2.38.0", "Alloy Core 1.5.0"],
      });
      expect(jira.ticket("PDCL-1").links).toEqual([
        linkTo(100, { resolved: true }),
      ]);
      expect(jira.ticket("PDCL-3").fixVersions).toEqual([
        "Alloy Web SDK 2.37.1",
        "Alloy Web SDK 2.38.0",
      ]);
      expect(
        (await jira.getVersions("PDCL")).map(({ name, released }) => ({
          name,
          released,
        })),
      ).toEqual([
        { name: "Alloy Web SDK 2.38.0", released: true },
        { name: "Alloy Core 1.5.0", released: true },
      ]);
      expect(context.changeLog.warnings).toEqual([
        "PDCL-9 still has Alloy Server SDK Next, but that package wasn't in this release. Fix it by hand.",
      ]);
    });

    it("is safe to apply twice", async () => {
      const { jira, context } = setupRelease();
      await applyChanges(RELEASE, context);
      const writes = jira.writes.length;
      await applyChanges(RELEASE, createApplyContext(jira));
      expect(jira.writes.length).toBe(writes);
    });
  });

  describe("in any order", () => {
    const URL_A = "https://github.com/adobe/alloy/pull/1";
    const URL_B = "https://github.com/adobe/alloy/pull/2";
    // PR 1 opens as a draft, is ready for review, lands (Web SDK), and is
    // released in Alloy Web SDK 2.38.0. Follow-up PR 2 mentions the ticket,
    // then links it and lands (Web SDK and Server SDK). PR 3 links it and is
    // abandoned.
    const URL_C = "https://github.com/adobe/alloy/pull/3";
    const PLANS = [
      [
        {
          ticket: "PDCL-1",
          links: [{ url: URL_A, resolved: false }],
          status: "In Progress",
        },
      ],
      [
        {
          ticket: "PDCL-1",
          links: [{ url: URL_A, resolved: false }],
          status: "Review",
        },
      ],
      [
        {
          ticket: "PDCL-1",
          links: [{ url: URL_A, resolved: false }],
          status: "Verification",
          addFixVersions: ["Alloy Web SDK Next"],
        },
      ],
      [
        {
          ticket: "PDCL-1",
          links: [{ url: URL_A, resolved: true }],
          addFixVersions: ["Alloy Web SDK 2.38.0"],
          removeFixVersions: ["Alloy Web SDK Next"],
          status: "Closed",
        },
        {
          releaseVersion: "Alloy Web SDK 2.38.0",
          project: "PDCL",
          releaseDate: "2026-12-10",
        },
      ],
      [{ ticket: "PDCL-1", links: [{ url: URL_B, resolved: false }] }],
      [
        {
          ticket: "PDCL-1",
          links: [{ url: URL_B, resolved: false }],
          status: "Verification",
          addFixVersions: ["Alloy Web SDK Next", "Alloy Server SDK Next"],
        },
      ],
      [
        {
          ticket: "PDCL-1",
          links: [{ url: URL_C, resolved: false }],
          status: "Review",
        },
      ],
      [{ ticket: "PDCL-1", links: [{ url: URL_C, resolved: true }] }],
    ];

    const permutations = (items) =>
      items.length <= 1
        ? [items]
        : items.flatMap((item, index) =>
            permutations([
              ...items.slice(0, index),
              ...items.slice(index + 1),
            ]).map((rest) => [item, ...rest]),
          );

    const finalState = async (plans) => {
      const { jira, context } = setup({
        tickets: [{ key: "PDCL-1", status: "New" }],
      });
      for (const plan of plans) await applyChanges(plan, context);
      const ticket = jira.ticket("PDCL-1");
      return {
        status: ticket.status,
        fixVersions: [...ticket.fixVersions].sort(),
        links: ticket.links
          .map((link) => `${link.object.title}:${link.object.status.resolved}`)
          .sort(),
        versions: (await jira.getVersions("PDCL"))
          .map(({ name, released }) => `${name}:${released}`)
          .sort(),
      };
    };

    it("ends in the same state for every order", async () => {
      const expected = await finalState(PLANS);
      expect(expected).toEqual({
        status: "Closed",
        fixVersions: ["Alloy Server SDK Next", "Alloy Web SDK 2.38.0"],
        links: [
          "adobe/alloy#1:true",
          "adobe/alloy#2:false",
          "adobe/alloy#3:true",
        ],
        versions: [
          "Alloy Server SDK Next:false",
          "Alloy Web SDK 2.38.0:true",
          "Alloy Web SDK Next:false",
        ],
      });
      // Every order of six plans (720); the other two go first or last.
      for (const order of permutations([0, 2, 3, 5, 6, 7])) {
        const plans = [PLANS[1], ...order.map((i) => PLANS[i]), PLANS[4]];
        expect(await finalState(plans)).toEqual(expected);
        expect(await finalState([...plans].reverse())).toEqual(expected);
      }
    });
  });
});

describe("validateChanges", () => {
  const validate = (plan) =>
    validateChanges(plan, { repository: "adobe/alloy" });

  it("accepts PR and release plans", () => {
    const pr = [
      {
        ticket: "PDCL-1",
        links: [LINK],
        status: "Verification",
        addFixVersions: ["Alloy Web SDK Next"],
      },
    ];
    expect(validate(pr)).toBe(pr);
    const release = [
      {
        ticket: "PDCL-1",
        links: [{ ...LINK, resolved: true }],
        addFixVersions: ["Alloy Web SDK 2.38.0"],
        removeFixVersions: ["Alloy Web SDK Next"],
        status: "Closed",
      },
      {
        releaseVersion: "Alloy Web SDK 2.38.0",
        project: "PDCL",
        releaseDate: "2026-12-10",
      },
    ];
    expect(validate(release)).toBe(release);
  });

  it("rejects a plan that isn't an array", () => {
    expect(() => validate({ ticket: "PDCL-1" })).toThrow("JSON array");
  });

  it("only accepts links to this repository's PRs", () => {
    for (const url of [
      "https://evil.example/adobe/alloy/pull/1",
      "https://github.com/someone/alloy/pull/1",
      "https://github.com/adobe/alloy/pull/1/../../evil",
      "javascript:alert(1)",
    ]) {
      expect(() =>
        validate([{ ticket: "PDCL-1", links: [{ ...LINK, url }] }]),
      ).toThrow("each link needs a url to a adobe/alloy PR, and resolved");
    }
  });

  it("rejects unknown fields, bad keys, and bad versions", () => {
    expect(() =>
      validate([{ ticket: "PDCL-1", removeLinks: [PR_URL] }]),
    ).toThrow('unknown field "removeLinks"');
    expect(() =>
      validate([{ ticket: "PDCL-1", links: [{ ...LINK, title: "x" }] }]),
    ).toThrow("each link needs a url");
    expect(() => validate([{ ticket: "pdcl 1" }])).toThrow(
      "ticket must be a ticket key",
    );
    expect(() => validate([{ ticket: "PDCL-1", status: "Done" }])).toThrow(
      "status must be one of In Progress, Review, Verification, Closed",
    );
    expect(() =>
      validate([{ ticket: "PDCL-1", addFixVersions: ["Whatever Next"] }]),
    ).toThrow('addFixVersions can\'t contain "Whatever Next"');
    expect(() =>
      validate([
        { ticket: "PDCL-1", removeFixVersions: ["Alloy Web SDK 2.38.0"] },
      ]),
    ).toThrow('removeFixVersions can\'t contain "Alloy Web SDK 2.38.0"');
    expect(() =>
      validate([
        {
          releaseVersion: "Alloy Web SDK 2.38.0",
          project: "OTHER",
          releaseDate: "today",
        },
      ]),
    ).toThrow(/managed project[\s\S]*YYYY-MM-DD/);
  });
});
