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
  COMMENT_MARKER,
  escapeTableCell,
  readCommentState,
  renderComment,
} from "./comment.js";

describe("renderComment", () => {
  it("lists notes, warnings, and state", () => {
    const body = renderComment({
      warnings: ["PDCL-3 is mentioned without a closing keyword."],
      notes: ["A note."],
      state: { linked: ["PDCL-1"] },
    });
    expect(body.startsWith(COMMENT_MARKER)).toBe(true);
    expect(body).toContain("A note.");
    expect(body).toContain("- PDCL-3 is mentioned without a closing keyword.");
    expect(readCommentState(body)).toEqual({ linked: ["PDCL-1"] });
  });

  it("keeps a minimal comment when there are no notes or warnings", () => {
    const body = renderComment({
      warnings: [],
      notes: [],
      state: { linked: [] },
    });
    expect(body.startsWith(COMMENT_MARKER)).toBe(true);
    expect(body).toContain("Updated by Jira Sync");
    expect(readCommentState(body)).toEqual({ linked: [] });
  });
});

describe("readCommentState", () => {
  it("returns an empty state for missing or malformed state", () => {
    expect(readCommentState(undefined)).toEqual({ linked: [] });
    expect(readCommentState("<!-- jira-sync-state {nope} -->")).toEqual({
      linked: [],
    });
  });

  it("drops values that aren't ticket keys", () => {
    expect(
      readCommentState(
        '<!-- jira-sync-state {"linked":["PDCL-1","../x",5]} -->',
      ),
    ).toEqual({ linked: ["PDCL-1"] });
  });
});

describe("escapeTableCell", () => {
  it("escapes backslashes, pipes, and line breaks", () => {
    expect(escapeTableCell("a\\|b|c\nd")).toBe("a\\\\\\|b\\|c d");
  });
});
