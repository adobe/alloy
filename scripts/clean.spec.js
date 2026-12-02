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
import os from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanPaths } from "./clean.js";

describe("cleanPaths", () => {
  let cwd;

  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), "clean-spec-"));
  });

  afterEach(() => {
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  it("removes a directory recursively", () => {
    fs.mkdirSync(path.join(cwd, "coverage", "nested"), { recursive: true });
    fs.writeFileSync(path.join(cwd, "coverage", "nested", "a.txt"), "x");

    cleanPaths(["coverage"], cwd);

    expect(fs.existsSync(path.join(cwd, "coverage"))).toBe(false);
  });

  it("removes a file", () => {
    fs.writeFileSync(path.join(cwd, "notes.txt"), "x");

    cleanPaths(["notes.txt"], cwd);

    expect(fs.existsSync(path.join(cwd, "notes.txt"))).toBe(false);
  });

  it("removes every file matching a glob pattern and leaves others", () => {
    fs.writeFileSync(path.join(cwd, "package-adobe-alloy-1.zip"), "x");
    fs.writeFileSync(path.join(cwd, "package-adobe-alloy-2.zip"), "x");
    fs.writeFileSync(path.join(cwd, "keep.zip"), "x");

    cleanPaths(["package-adobe-alloy*.zip"], cwd);

    expect(fs.existsSync(path.join(cwd, "package-adobe-alloy-1.zip"))).toBe(
      false,
    );
    expect(fs.existsSync(path.join(cwd, "package-adobe-alloy-2.zip"))).toBe(
      false,
    );
    expect(fs.existsSync(path.join(cwd, "keep.zip"))).toBe(true);
  });

  it("removes directories matched by a glob pattern", () => {
    fs.mkdirSync(path.join(cwd, "dist-a"));
    fs.mkdirSync(path.join(cwd, "dist-b"));
    fs.writeFileSync(path.join(cwd, "dist-a", "f.js"), "x");

    cleanPaths(["dist-*"], cwd);

    expect(fs.existsSync(path.join(cwd, "dist-a"))).toBe(false);
    expect(fs.existsSync(path.join(cwd, "dist-b"))).toBe(false);
  });

  it("does not throw for non-existent paths", () => {
    expect(() => cleanPaths(["does-not-exist"], cwd)).not.toThrow();
    expect(() => cleanPaths(["missing-*.zip"], cwd)).not.toThrow();
  });

  it("processes multiple patterns in one call", () => {
    fs.mkdirSync(path.join(cwd, "a"));
    fs.writeFileSync(path.join(cwd, "b.log"), "x");

    cleanPaths(["a", "*.log"], cwd);

    expect(fs.existsSync(path.join(cwd, "a"))).toBe(false);
    expect(fs.existsSync(path.join(cwd, "b.log"))).toBe(false);
  });
});
