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
import { renamedVersion } from "./renameReleaseVersions.js";

describe("renamedVersion", () => {
  it("prefixes Web SDK versions with Alloy", () => {
    expect(renamedVersion("Web SDK 2.36.1")).toBe("Alloy Web SDK 2.36.1");
    expect(renamedVersion("Web SDK Next")).toBe("Alloy Web SDK Next");
    expect(renamedVersion("Web SDK Extension 2.39.0")).toBe(
      "Alloy Web SDK Extension 2.39.0",
    );
    expect(renamedVersion("Web SDK Extension Next")).toBe(
      "Alloy Web SDK Extension Next",
    );
  });

  it("leaves other versions alone", () => {
    expect(renamedVersion("alloy-2.9.0")).toBeNull();
    expect(renamedVersion("AEP26.5")).toBeNull();
    expect(renamedVersion("ACDL Extension 2.1.2")).toBeNull();
    expect(renamedVersion("Alloy Web SDK Next")).toBeNull();
  });
});
