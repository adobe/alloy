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

import { describe, expect, it, vi } from "vitest";
import createSetIdentity from "../../../../../src/lib/actions/setIdentity/createSetIdentity";

describe("Set Identity", () => {
  it("forwards a snapshot of namespace entries and policy and returns the command result", async () => {
    const instance = vi.fn().mockResolvedValue({});
    const instanceManager = {
      getInstance: vi.fn().mockReturnValue(instance),
    };
    const action = createSetIdentity({ instanceManager });
    const settings = {
      instanceName: "custom",
      namespace: "CRMID",
      identities: [
        {
          id: "customer",
          xid: "cross-device",
          authenticatedState: "authenticated",
          namespace: { code: "metadata" },
          primaryPriority: 100,
        },
      ],
      onEventConflict: "merge",
    };

    await expect(action(settings)).resolves.toEqual({});
    expect(instanceManager.getInstance).toHaveBeenCalledWith("custom");
    expect(instance).toHaveBeenCalledWith("setIdentity", {
      namespace: settings.namespace,
      identities: settings.identities,
      onEventConflict: settings.onEventConflict,
    });
    settings.identities[0].namespace.code = "changed";
    settings.identities[0].primaryPriority = 0;
    expect(instance.mock.calls[0][1].identities[0]).toMatchObject({
      namespace: { code: "metadata" },
      primaryPriority: 100,
    });
  });

  it("preserves empty identity arrays and omitted policies", async () => {
    const instance = vi.fn().mockResolvedValue({});
    const action = createSetIdentity({
      instanceManager: { getInstance: () => instance },
    });
    await action({ instanceName: "alloy", namespace: "CRMID", identities: [] });
    expect(instance).toHaveBeenCalledWith("setIdentity", {
      namespace: "CRMID",
      identities: [],
    });
  });

  it("propagates SDK validation failures", async () => {
    const error = new Error("ECID is SDK-managed");
    const action = createSetIdentity({
      instanceManager: {
        getInstance: () => vi.fn().mockRejectedValue(error),
      },
    });
    await expect(
      action({ instanceName: "alloy", namespace: "ECID", identities: [] }),
    ).rejects.toBe(error);
  });

  it("rejects an unconfigured instance", () => {
    const action = createSetIdentity({
      instanceManager: { getInstance: () => undefined },
    });
    expect(() => action({ instanceName: "missing" })).toThrow(
      'Failed to set identity for instance "missing". No matching instance was configured with this name.',
    );
  });
});
