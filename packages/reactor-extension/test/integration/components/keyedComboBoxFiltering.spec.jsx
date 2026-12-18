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

import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { ComboBoxItem } from "@react-spectrum/s2";
import TestForm from "../helpers/TestForm";
import FormKeyedComboBox from "../../../src/view/forms/fields/KeyedComboBox";
import renderView from "../helpers/renderView";

const items = [
  { value: "enabled", label: "Enabled" },
  { value: "disabled", label: "Disabled" },
  { value: "other", label: "Other" },
];

describe("KeyedComboBox filtering", () => {
  let view;
  let input;

  const setup = async (initialValue = "") => {
    view = await renderView(() => (
      <TestForm initialValues={{ setting: initialValue }}>
        {({ values }) => (
          <>
            <FormKeyedComboBox
              name="setting"
              label="Setting"
              items={items}
              getKey={(item) => item.value}
              getLabel={(item) => item.label}
              width="size-5000"
            >
              {(item) => (
                <ComboBoxItem key={item.value} id={item.value}>
                  {item.label}
                </ComboBoxItem>
              )}
            </FormKeyedComboBox>
            <output data-test-id="value">{values.setting}</output>
          </>
        )}
      </TestForm>
    ));
    input = view.getByRole("combobox", { name: "Setting" });
  };

  afterEach(() => {
    view?.unmount();
  });

  it("shows the label of the current value", async () => {
    await setup("disabled");
    await expect.element(input).toHaveValue("Disabled");
  });

  it("filters the options by label", async () => {
    await setup();
    await input.fill("dis");
    await expect
      .element(view.getByRole("option", { name: "Disabled" }))
      .toBeVisible();
    await expect
      .element(view.getByRole("option", { name: "Enabled" }))
      .not.toBeInTheDocument();
  });

  it("filters the options by key", async () => {
    await setup();
    await input.fill("oth");
    await expect
      .element(view.getByRole("option", { name: "Other" }))
      .toBeVisible();
    await expect
      .element(view.getByRole("option", { name: "Enabled" }))
      .not.toBeInTheDocument();
  });

  it("shows every option again after closing and reopening", async () => {
    await setup();
    await input.fill("dis");
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(view.getByRole("option", { name: "Enabled" }))
      .toBeVisible();
    await expect
      .element(view.getByRole("option", { name: "Other" }))
      .toBeVisible();
  });

  it("stores the key when an option is selected", async () => {
    await setup();
    await input.fill("dis");
    await view.getByRole("option", { name: "Disabled" }).click();
    await expect
      .element(view.getByTestId("value"))
      .toHaveTextContent("disabled");
    await expect.element(input).toHaveValue("Disabled");
  });
});
