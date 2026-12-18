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

import { describe, it, expect } from "vitest";
import { getServiceStatus } from "../../../../../src/view/components/overrides/hooks";

describe("getServiceStatus", () => {
  it("assumes every service is enabled when there is no API result", () => {
    const status = getServiceStatus(undefined);
    Object.values(status).forEach(({ value }) => {
      expect(value).toBe(true);
    });
  });

  it("maps Blackbird keys to override field names", () => {
    const status = getServiceStatus({
      com_adobe_analytics: { enabled: false },
    });
    expect(status.com_adobe_analytics).toEqual({
      fieldName: "com_adobe_analytics.enabled",
      value: false,
    });
    expect(status.com_adobe_experience_platform_ode.fieldName).toBe(
      "com_adobe_experience_platform.com_adobe_edge_ode.enabled",
    );
  });

  it("reads the identity service from idSyncEnabled", () => {
    const status = getServiceStatus({
      com_adobe_identity: { idSyncEnabled: false },
    });
    expect(status.com_adobe_identity.value).toBe(false);
    expect(status.com_adobe_identity.fieldName).toBeUndefined();
  });

  it("returns a frozen object", () => {
    expect(Object.isFrozen(getServiceStatus({}))).toBe(true);
  });
});
