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

import path from "path";
import { fileURLToPath } from "url";
import { describe, expect, it } from "vitest";
import { WORKSPACE_PACKAGES } from "./testFakes.js";
import {
  affectedPackages,
  isReleaseVersionName,
  isStableVersion,
  hasReleaseVersionFor,
  releaseNameOfNextVersion,
  nextVersionName,
  parseChangesetPackages,
  readWorkspacePackages,
  releaseNamesFor,
  releaseVersionName,
} from "./versions.js";

describe("version names", () => {
  it("builds next and release versions", () => {
    expect(nextVersionName("Alloy Web SDK")).toBe("Alloy Web SDK Next");
    expect(releaseVersionName("Alloy Web SDK", "2.38.0")).toBe(
      "Alloy Web SDK 2.38.0",
    );
  });

  it("recognizes release versions", () => {
    expect(isReleaseVersionName("Alloy Web SDK 2.38.0")).toBe(true);
    expect(isReleaseVersionName("Alloy Web SDK Extension 2.40.0")).toBe(true);
    expect(isReleaseVersionName("Alloy Core 1.5.0")).toBe(true);
    expect(isReleaseVersionName("Alloy Web SDK Next")).toBe(false);
    expect(isReleaseVersionName("Web SDK 2.36.1")).toBe(false);
    expect(isReleaseVersionName("AEP26.5")).toBe(false);
    expect(isReleaseVersionName("Alloy Web SDK 2.38.0-beta.1")).toBe(false);
  });

  it("recognizes stable versions", () => {
    expect(isStableVersion("2.38.0")).toBe(true);
    expect(isStableVersion("2.38.0-beta.2")).toBe(false);
  });
});

describe("next and release versions per release name", () => {
  it("finds release versions for a release name only", () => {
    const fixVersions = ["AEP26.5", "Alloy Web SDK Extension 2.40.0"];
    expect(hasReleaseVersionFor(fixVersions, "Alloy Web SDK Extension")).toBe(
      true,
    );
    expect(hasReleaseVersionFor(fixVersions, "Alloy Web SDK")).toBe(false);
    expect(hasReleaseVersionFor(["Alloy Web SDK Next"], "Alloy Web SDK")).toBe(
      false,
    );
  });

  it("reads the release name of a next version", () => {
    expect(releaseNameOfNextVersion("Alloy Web SDK Extension Next")).toBe(
      "Alloy Web SDK Extension",
    );
    expect(releaseNameOfNextVersion("Alloy Web SDK 2.38.0")).toBeNull();
  });
});

describe("parseChangesetPackages", () => {
  it("reads package names from the frontmatter", () => {
    expect(
      parseChangesetPackages(
        "---\n\"@adobe/alloy-core\": patch\n'@adobe/alloy': minor\nreactor-extension-alloy: major\n---\n\nFixed: a thing.\n",
      ),
    ).toEqual(["@adobe/alloy-core", "@adobe/alloy", "reactor-extension-alloy"]);
  });

  it("returns nothing for an empty changeset", () => {
    expect(parseChangesetPackages("---\n---\n")).toEqual([]);
    expect(parseChangesetPackages("no frontmatter")).toEqual([]);
  });
});

describe("affectedPackages", () => {
  it("adds every package that depends on a named one", () => {
    expect(
      affectedPackages(["@adobe/alloy-core"], WORKSPACE_PACKAGES).sort(),
    ).toEqual([
      "@adobe/alloy",
      "@adobe/alloy-core",
      "@adobe/alloy-node",
      "@adobe/alloy-sandbox-browser",
      "reactor-extension-alloy",
    ]);
    expect(
      affectedPackages(["@adobe/alloy"], WORKSPACE_PACKAGES).sort(),
    ).toEqual([
      "@adobe/alloy",
      "@adobe/alloy-sandbox-browser",
      "reactor-extension-alloy",
    ]);
    expect(
      affectedPackages(["reactor-extension-alloy"], WORKSPACE_PACKAGES),
    ).toEqual(["reactor-extension-alloy"]);
  });
});

describe("releaseNamesFor", () => {
  it("maps packages with a release name, in a stable order", () => {
    expect(
      releaseNamesFor([
        "@adobe/alloy-sandbox-browser",
        "@adobe/alloy-core",
        "@adobe/alloy",
      ]),
    ).toEqual(["Alloy Web SDK", "Alloy Core"]);
  });
});

describe("readWorkspacePackages", () => {
  it("reads this repository's packages and their workspace dependencies", () => {
    const rootDir = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../..",
    );
    const packages = readWorkspacePackages(rootDir);
    const byName = Object.fromEntries(
      packages.map((pkg) => [pkg.name, pkg.dependencies]),
    );
    expect(byName["@adobe/alloy"]).toContain("@adobe/alloy-core");
    expect(byName["@adobe/alloy-node"]).toContain("@adobe/alloy-core");
    expect(byName["reactor-extension-alloy"]).toContain("@adobe/alloy");
  });
});
