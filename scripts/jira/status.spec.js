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
import { MANAGED_PROJECTS } from "./config.js";
import {
  PR_STATE,
  classifyPullRequest,
  deriveTicketStatus,
  findStatusPath,
  resolveTargetStatus,
} from "./status.js";

const story = MANAGED_PROJECTS.PDCL.workflows.Story;
const bug = MANAGED_PROJECTS.PDCL.workflows.Bug;

describe("classifyPullRequest", () => {
  const pr = (overrides) => ({
    state: "open",
    draft: false,
    merged_at: null,
    base: { ref: "main" },
    ...overrides,
  });

  it("classifies each PR state", () => {
    expect(classifyPullRequest(pr({ draft: true }), "main")).toBe(
      PR_STATE.DRAFT,
    );
    expect(classifyPullRequest(pr({}), "main")).toBe(PR_STATE.OPEN);
    expect(
      classifyPullRequest(pr({ state: "closed", merged_at: "x" }), "main"),
    ).toBe(PR_STATE.LANDED);
    expect(
      classifyPullRequest(
        pr({ state: "closed", merged_at: "x", base: { ref: "feature" } }),
        "main",
      ),
    ).toBe(PR_STATE.MERGED_ELSEWHERE);
    expect(classifyPullRequest(pr({ state: "closed" }), "main")).toBe(
      PR_STATE.ABANDONED,
    );
  });

  it("counts an open PR against any branch as open", () => {
    expect(classifyPullRequest(pr({ base: { ref: "feature" } }), "main")).toBe(
      PR_STATE.OPEN,
    );
  });
});

describe("deriveTicketStatus", () => {
  it("returns null without PRs", () => {
    expect(deriveTicketStatus([])).toBeNull();
  });

  it("maps a single PR state to a status", () => {
    expect(deriveTicketStatus([PR_STATE.DRAFT])).toBe("In Progress");
    expect(deriveTicketStatus([PR_STATE.OPEN])).toBe("Review");
    expect(deriveTicketStatus([PR_STATE.MERGED_ELSEWHERE])).toBe("Review");
    expect(deriveTicketStatus([PR_STATE.LANDED])).toBe("Verification");
    expect(deriveTicketStatus([PR_STATE.ABANDONED])).toBe("In Progress");
  });

  it("ignores abandoned PRs while any other PR is live", () => {
    expect(deriveTicketStatus([PR_STATE.LANDED, PR_STATE.ABANDONED])).toBe(
      "Verification",
    );
  });

  it("lets the least advanced PR decide", () => {
    expect(deriveTicketStatus([PR_STATE.LANDED, PR_STATE.OPEN])).toBe("Review");
    expect(
      deriveTicketStatus([PR_STATE.LANDED, PR_STATE.OPEN, PR_STATE.DRAFT]),
    ).toBe("In Progress");
  });
});

describe("resolveTargetStatus", () => {
  it("keeps statuses the workflow has", () => {
    expect(resolveTargetStatus(story, "Review")).toBe("Review");
  });

  it("falls back to the closest earlier status", () => {
    expect(resolveTargetStatus(bug, "Review")).toBe("In Progress");
    expect(resolveTargetStatus(bug, "Verification")).toBe("Verification");
  });

  it("returns null for unknown statuses", () => {
    expect(resolveTargetStatus(story, "Nope")).toBeNull();
  });
});

describe("findStatusPath", () => {
  it("returns an empty path when already there", () => {
    expect(findStatusPath(story, "Review", "Review")).toEqual([]);
  });

  it("finds multi-step paths", () => {
    expect(findStatusPath(story, "New", "Review")).toEqual([
      "In Progress",
      "Review",
    ]);
    expect(findStatusPath(story, "Verification", "Review")).toEqual([
      "In Progress",
      "Review",
    ]);
    expect(findStatusPath(story, "Needs More Info", "Verification")).toEqual([
      "New",
      "In Progress",
      "Verification",
    ]);
  });

  it("goes straight to Closed when it can", () => {
    expect(findStatusPath(story, "Verification", "Closed")).toEqual(["Closed"]);
  });

  it("returns null when there is no path", () => {
    expect(findStatusPath(story, "Closed", "Review")).toBeNull();
    expect(findStatusPath(story, "Planning", "Review")).toBeNull();
    expect(findStatusPath(bug, "New", "Review")).toBeNull();
  });
});
