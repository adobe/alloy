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
import createResetIdentity from "../../../../../src/lib/actions/resetIdentity/createResetIdentity";

describe("Reset Identity", () => {
  it("forwards a snapshot of selected namespaces and returns the command result", async () => {
    const instance = vi.fn().mockResolvedValue({});
    const instanceManager = {
      getInstance: vi.fn().mockReturnValue(instance),
    };
    const action = createResetIdentity({ instanceManager });
    const namespaces = ["CRMID", "EMAIL"];
    await expect(
      action({ instanceName: "custom", namespaces }),
    ).resolves.toEqual({});
    expect(instanceManager.getInstance).toHaveBeenCalledWith("custom");
    expect(instance).toHaveBeenCalledWith("resetIdentity", {
      namespaces: ["CRMID", "EMAIL"],
    });
    namespaces.push("LOYALTY");
    expect(instance.mock.calls[0][1].namespaces).toEqual(["CRMID", "EMAIL"]);
  });

  it("resets all application identities when namespaces are omitted", async () => {
    const instance = vi.fn().mockResolvedValue({});
    const action = createResetIdentity({
      instanceManager: { getInstance: () => instance },
    });
    await action({ instanceName: "alloy" });
    expect(instance).toHaveBeenCalledWith("resetIdentity", {});
  });

  it("does not turn an invalid empty list into reset-all", async () => {
    const error = new Error("namespaces must not be empty");
    const instance = vi.fn().mockRejectedValue(error);
    const action = createResetIdentity({
      instanceManager: { getInstance: () => instance },
    });
    await expect(
      action({ instanceName: "alloy", namespaces: [] }),
    ).rejects.toBe(error);
    expect(instance).toHaveBeenCalledWith("resetIdentity", { namespaces: [] });
  });

  it("rejects an unconfigured instance", () => {
    const action = createResetIdentity({
      instanceManager: { getInstance: () => undefined },
    });
    expect(() => action({ instanceName: "missing" })).toThrow(
      'Failed to reset identity for instance "missing". No matching instance was configured with this name.',
    );
  });
});
