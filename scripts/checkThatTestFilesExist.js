#!/usr/bin/env node

/*
Copyright 2019 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import { safePathJoin } from "./helpers/path.js";

const ignorePatterns = [
  "**/.*",
  "**/constants/**",
  "**/index.{js,ts}",
  "baseCode.{js,ts}",
  "standalone.{js,ts}",
];

const specExtension = ".spec.js";

const isDirectory = (dirPath) => {
  try {
    return fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
};

export const shouldIgnoreFile = (relativePath) => {
  return ignorePatterns.some((pattern) =>
    path.matchesGlob(relativePath, pattern),
  );
};

const collectSourceFiles = (srcRoot, currentDir = srcRoot, results = []) => {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const entryPath = path.join(currentDir, entry.name);
    const relativePath = path.relative(srcRoot, entryPath);

    if (shouldIgnoreFile(relativePath)) {
      continue;
    }

    let isDir = entry.isDirectory();
    let isFile = entry.isFile();
    if (entry.isSymbolicLink()) {
      try {
        const stats = fs.statSync(entryPath);
        isDir = stats.isDirectory();
        isFile = stats.isFile();
      } catch {
        continue;
      }
    }

    if (isDir) {
      collectSourceFiles(srcRoot, entryPath, results);
    } else if (isFile) {
      results.push(relativePath);
    }
  }

  return results;
};

export const findMissingTestFiles = (baseDir) => {
  const packagesRoot = path.join(baseDir, "packages");
  const srcTestPairs = [];

  if (isDirectory(packagesRoot)) {
    for (const entry of fs.readdirSync(packagesRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name === "node_modules") {
        continue;
      }
      const srcRoot = path.join(packagesRoot, entry.name, "src");
      if (isDirectory(srcRoot)) {
        const testRoot = path.join(
          packagesRoot,
          entry.name,
          "test",
          "unit",
          "specs",
        );
        srcTestPairs.push({ srcRoot, testRoot });
      }
    }
  }

  const legacySrcDir = path.join(baseDir, "src");
  if (isDirectory(legacySrcDir)) {
    srcTestPairs.push({
      srcRoot: legacySrcDir,
      testRoot: path.join(baseDir, "test", "unit", "specs"),
    });
  }

  const missingTestFiles = new Set();

  for (const { srcRoot, testRoot } of srcTestPairs) {
    for (const pathRelativeToSrcDir of collectSourceFiles(srcRoot)) {
      const pathRelativeToTestDir = path.join(
        path.dirname(pathRelativeToSrcDir),
        `${path.basename(
          pathRelativeToSrcDir,
          path.extname(pathRelativeToSrcDir),
        )}${specExtension}`,
      );
      const testFile = path.join(testRoot, pathRelativeToTestDir);

      if (!fs.existsSync(testFile)) {
        missingTestFiles.add(path.relative(baseDir, testFile));
      }
    }
  }

  return Array.from(missingTestFiles).sort();
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const filename = fileURLToPath(import.meta.url);
  const dirname = path.dirname(filename);
  const baseDir = safePathJoin(dirname, "../");
  const missingTestFiles = findMissingTestFiles(baseDir);

  if (missingTestFiles.length > 0) {
    console.error("Test files are missing for their respective source files:");
    missingTestFiles.forEach((missingTestFile) => {
      console.error(`- ${missingTestFile}`);
    });
    process.exitCode = 1;
  }
}
