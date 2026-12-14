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
import ResetIdentityView from "../../../src/view/actions/resetIdentityView";

describe("Reset identity action", () => {
  const extensionSettings = { instances: [{ name: "alloy" }] };
  let driver;
  let view;
  let cleanup;

  beforeEach(async () => {
    ({ view, driver, cleanup } = await useView(ResetIdentityView));
  });
  afterEach(() => cleanup());

  it("omits namespace selection to reset all application identities", async () => {
    await driver.init({ extensionSettings });
    await field(view.getByTestId("namespacesAllOption")).expectChecked();
    await driver.expectValidate().toBe(true);
    await driver.expectSettings().toEqual({ instanceName: "alloy" });
  });

  it("requires manual namespaces and explicitly removes all without saving hidden fields", async () => {
    await driver.init({
      extensionSettings,
      settings: { namespaces: ["CRMID"] },
    });
    await field(view.getByTestId("namespacesFormOption")).expectChecked();
    await field(view.getByTestId("namespaces0Field")).fill("");
    await driver.expectValidate().toBe(false);
    await field(view.getByTestId("namespacesAllOption")).click();
    await driver.expectValidate().toBe(true);
    await driver.expectSettings().toEqual({ instanceName: "alloy" });

    await field(view.getByTestId("namespacesDataElementOption")).click();
    await field(view.getByTestId("namespacesDataElementField")).fill(
      "%namespaces%",
    );
    await driver.expectValidate().toBe(true);
    await driver.expectSettings().toEqual({
      instanceName: "alloy",
      namespaces: "%namespaces%",
    });
    await field(view.getByTestId("namespacesAllOption")).click();
    await driver.expectValidate().toBe(true);
    await driver.expectSettings().toEqual({ instanceName: "alloy" });
  });

  it.each([{}, { instances: [] }])(
    "loads without configured sandbox instances %j",
    async (extensionSettings) => {
      await driver.init({ extensionSettings });
      await driver.expectValidate().toBe(true);
      await driver.expectSettings().toEqual({});
    },
  );

  it.each([{ namespaces: ["CRMID", "EMAIL"] }, { namespaces: "%namespaces%" }])(
    "round-trips namespace selection %j",
    async ({ namespaces }) => {
      const settings = { instanceName: "alloy", namespaces };
      await driver.init({ extensionSettings, settings });
      await driver.expectValidate().toBe(true);
      await driver.expectSettings().toEqual(settings);
    },
  );

  it.each([
    { namespaces: [] },
    { namespaces: [""] },
    { namespaces: ["CRMID", "ECID"] },
    { namespaces: ["CRMID", "CRMID"] },
  ])("rejects reserved or duplicate namespaces %j", async ({ namespaces }) => {
    await driver.init({
      extensionSettings,
      settings: { namespaces },
    });
    await driver.expectValidate().toBe(false);
  });
});
