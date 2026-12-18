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
import { render } from "vitest-browser-react";
import { useRef } from "react";
import PropTypes from "prop-types";
import { useForm } from "@tanstack/react-form";
import { formContext } from "../../../src/view/forms/formContext";
import {
  useFieldValue,
  useFieldValues,
} from "../../../src/view/utils/useFieldValue";

let formApi;

const Reader = ({ names }) => {
  const renders = useRef(0);
  renders.current += 1;
  const values = useFieldValues(names);
  return (
    <>
      <output data-test-id="values">{JSON.stringify(values)}</output>
      <output data-test-id="renders">{renders.current}</output>
    </>
  );
};
Reader.propTypes = { names: PropTypes.array.isRequired };

const Single = () => (
  <output data-test-id="single">{useFieldValue("a.b")}</output>
);

const Harness = ({ children }) => {
  const form = useForm({
    defaultValues: { a: { b: "one" }, c: "two", d: "other" },
  });
  formApi = form;
  return <formContext.Provider value={form}>{children}</formContext.Provider>;
};
Harness.propTypes = { children: PropTypes.node.isRequired };

describe("useFieldValues", () => {
  it("returns the values in order, including nested paths", async () => {
    const view = await render(
      <Harness>
        <Reader names={["c", "a.b"]} />
      </Harness>,
    );
    await expect
      .element(view.getByTestId("values"))
      .toHaveTextContent('["two","one"]');
    view.unmount();
  });

  it("updates when a watched field changes", async () => {
    const view = await render(
      <Harness>
        <Reader names={["c"]} />
      </Harness>,
    );
    formApi.setFieldValue("c", "changed");
    await expect
      .element(view.getByTestId("values"))
      .toHaveTextContent('["changed"]');
    view.unmount();
  });

  it("does not re-render when an unrelated field changes", async () => {
    const view = await render(
      <Harness>
        <Reader names={["c"]} />
      </Harness>,
    );
    const before = view.getByTestId("renders").element().textContent;
    formApi.setFieldValue("d", "changed");
    formApi.setFieldValue("d", "changed again");
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    expect(view.getByTestId("renders").element().textContent).toBe(before);
    view.unmount();
  });
});

describe("useFieldValue", () => {
  it("returns the value of a nested field", async () => {
    const view = await render(
      <Harness>
        <Single />
      </Harness>,
    );
    await expect.element(view.getByTestId("single")).toHaveTextContent("one");
    view.unmount();
  });
});
