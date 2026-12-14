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

import { afterEach, beforeEach, describe, it } from "vitest";
import useView from "../helpers/useView";
import field from "../helpers/field";
import SetIdentityView from "../../../src/view/actions/setIdentityView";

describe("Set identity action", () => {
  const extensionSettings = { instances: [{ name: "alloy" }] };
  let view;
  let driver;
  let cleanup;

  beforeEach(async () => {
    ({ view, driver, cleanup } = await useView(SetIdentityView));
  });
  afterEach(() => cleanup());

  it.each([{}, { instances: [] }])(
    "loads without configured sandbox instances %j",
    async (extensionSettings) => {
      const settings = { namespace: "CRMID", identities: [] };
      await driver.init({ extensionSettings, settings });
      await driver.expectValidate().toBe(true);
      await driver.expectSettings().toEqual(settings);
    },
  );

  it("edits namespace entries, priorities, and conflict policy", async () => {
    await driver.init({ extensionSettings });
    await field(view.getByTestId("namespaceTextField")).fill("CRMID");
    await field(view.getByTestId("identities.0.idTextField")).fill("customer");
    await field(view.getByTestId("identities.0.xidTextField")).fill(
      "cross-device",
    );
    await field(view.getByTestId("identities.0.namespaceCodeTextField")).fill(
      "metadata",
    );
    await field(
      view.getByTestId("identities.0.authenticatedStateauthenticatedOption"),
    ).click();
    await field(
      view.getByTestId("identities.0.primaryPriorityNumberField"),
    ).fill("100");
    await field(view.getByTestId("onEventConflictmergeOption")).click();

    await driver.expectValidate().toBe(true);
    await driver.expectSettings().toEqual({
      instanceName: "alloy",
      namespace: "CRMID",
      identities: [
        {
          id: "customer",
          xid: "cross-device",
          namespace: { code: "metadata" },
          authenticatedState: "authenticated",
          primaryPriority: 100,
        },
      ],
      onEventConflict: "merge",
    });
  });

  it("round-trips full entries, including zero and omitted priorities", async () => {
    const settings = {
      instanceName: "alloy",
      namespace: "EMAIL",
      identities: [
        {
          id: "first",
          primaryPriority: 0,
          namespace: { code: "metadata" },
          authenticatedState: "loggedOut",
        },
        { xid: "second" },
      ],
      onEventConflict: "error",
    };
    await driver.init({ extensionSettings, settings });
    await driver.expectValidate().toBe(true);
    await driver.expectSettings().toEqual(settings);
  });

  it("stores an explicit empty namespace with the default conflict policy", async () => {
    await driver.init({
      extensionSettings,
      settings: { namespace: "CRMID", identities: [] },
    });
    await driver.expectValidate().toBe(true);
    await driver.expectSettings().toEqual({
      instanceName: "alloy",
      namespace: "CRMID",
      identities: [],
    });
  });

  it("supports data elements for identity arrays and policies", async () => {
    const settings = {
      instanceName: "alloy",
      namespace: "%namespace%",
      identities: "%identities%",
      onEventConflict: "%policy%",
    };
    await driver.init({ extensionSettings, settings });
    await driver.expectValidate().toBe(true);
    await driver.expectSettings().toEqual(settings);
  });

  it.each([-1, 0.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid primary priority %s",
    async (primaryPriority) => {
      await driver.init({
        extensionSettings,
        settings: {
          namespace: "CRMID",
          identities: [{ id: "customer", primaryPriority }],
        },
      });
      await driver.expectValidate().toBe(false);
    },
  );

  it.each(["", "ECID"])("rejects namespace %j", async (namespace) => {
    await driver.init({
      extensionSettings,
      settings: { namespace, identities: [] },
    });
    await driver.expectValidate().toBe(false);
  });
});
