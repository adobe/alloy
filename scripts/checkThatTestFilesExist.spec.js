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
import {
  findMissingTestFiles,
  shouldIgnoreFile,
} from "./checkThatTestFilesExist.js";

describe("checkThatTestFilesExist", () => {
  describe("shouldIgnoreFile", () => {
    it.each([
      ".DS_Store",
      "foo/.DS_Store",
      "a/b/.hidden",
      "constants/foo.js",
      "constants/nested/bar.ts",
      "components/Identity/constants/foo.js",
      "index.js",
      "index.ts",
      "components/Identity/index.js",
      "components/Identity/index.ts",
      "baseCode.js",
      "baseCode.ts",
      "standalone.js",
      "standalone.ts",
    ])("ignores %s", (relativePath) => {
      expect(shouldIgnoreFile(relativePath)).toBe(true);
    });

    it.each([
      "core/createComponent.js",
      "utils/isString.ts",
      "constants.js",
      "myconstants/foo.js",
      "index.mjs",
      "components/Identity/myIndex.js",
      "sub/baseCode.js",
      "baseCode.mjs",
      "sub/standalone.js",
      "standalone.mjs",
    ])("does not ignore %s", (relativePath) => {
      expect(shouldIgnoreFile(relativePath)).toBe(false);
    });
  });

  describe("findMissingTestFiles", () => {
    let rootDir;

    const writeFile = (...segments) => {
      const filePath = path.join(rootDir, ...segments);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, "");
    };

    beforeEach(() => {
      rootDir = fs.mkdtempSync(
        path.join(os.tmpdir(), "alloy-check-test-files-"),
      );
    });

    afterEach(() => {
      fs.rmSync(rootDir, { recursive: true, force: true });
    });

    it("finds missing unit spec files across packages and ignores excluded files", () => {
      writeFile("packages", "core", "src", "utils", "tested.js");
      writeFile(
        "packages",
        "core",
        "test",
        "unit",
        "specs",
        "utils",
        "tested.spec.js",
      );
      writeFile("packages", "core", "src", "utils", "untested.ts");
      writeFile("packages", "core", "src", "index.ts");
      writeFile("packages", "core", "src", "constants", "foo.js");
      writeFile("packages", "core", "src", ".DS_Store");

      writeFile("packages", "browser", "src", "baseCode.js");
      writeFile("packages", "browser", "src", "standalone.ts");
      writeFile("packages", "browser", "src", "sub", "baseCode.js");

      expect(findMissingTestFiles(rootDir)).toEqual([
        path.join(
          "packages",
          "browser",
          "test",
          "unit",
          "specs",
          "sub",
          "baseCode.spec.js",
        ),
        path.join(
          "packages",
          "core",
          "test",
          "unit",
          "specs",
          "utils",
          "untested.spec.js",
        ),
      ]);
    });

    it("supports legacy root src and test directories", () => {
      writeFile("src", "legacyTested.js");
      writeFile("test", "unit", "specs", "legacyTested.spec.js");
      writeFile("src", "legacyUntested.js");

      expect(findMissingTestFiles(rootDir)).toEqual([
        path.join("test", "unit", "specs", "legacyUntested.spec.js"),
      ]);
    });

    it("returns an empty array when neither packages nor legacy src exist", () => {
      expect(findMissingTestFiles(rootDir)).toEqual([]);
    });

    it("ignores non-directory entries under packages", () => {
      writeFile("packages", "README.md");
      expect(findMissingTestFiles(rootDir)).toEqual([]);
    });

    it("prunes ignored hidden directories and checks symlinked source files", () => {
      writeFile("packages", "core", "src", ".cache", "generated.js");
      writeFile("packages", "core", "src", "real.js");
      writeFile("packages", "core", "test", "unit", "specs", "real.spec.js");
      fs.symlinkSync(
        path.join(rootDir, "packages", "core", "src", "real.js"),
        path.join(rootDir, "packages", "core", "src", "alias.js"),
      );

      expect(findMissingTestFiles(rootDir)).toEqual([
        path.join("packages", "core", "test", "unit", "specs", "alias.spec.js"),
      ]);
    });
  });
});
