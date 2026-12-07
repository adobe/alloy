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

import form from "../forms/form";
import instancePicker from "../forms/instancePicker";
import fieldArray from "../forms/fieldArray";
import generateComponentFromForm from "../forms/generateComponentFromForm";
import { all, parentOf, rule } from "../forms/validation";

const resetIdentityForm = form(
  {
    wrapGetValidationShape: (getValidationShape) => (options) => {
      const validationShape = getValidationShape(options);
      return {
        ...validationShape,
        namespaces: all(
          validationShape.namespaces,
          rule(
            (values, ctx) =>
              parentOf(ctx).namespacesInputMethod !== "form" ||
              values.length > 0,
            "Leave a namespace field blank to reset all application identities; an empty namespace array is not allowed.",
          ),
          rule(
            (values, ctx) =>
              parentOf(ctx).namespacesInputMethod !== "form" ||
              new Set(values.filter(Boolean)).size ===
                values.filter(Boolean).length,
            "Duplicate namespaces are not allowed.",
          ),
        ),
      };
    },
  },
  [
    instancePicker({ name: "instanceName" }),
    fieldArray({
      name: "namespaces",
      label: "Namespaces",
      singularLabel: "Namespace",
      description:
        "Leave blank to remove all application-supplied identities, priorities, and policies. ECID and its cookies/cache are preserved. This is not a complete logout or server-side identity deletion.",
      dataElementDescription:
        "Provide a non-empty array of unique, non-empty namespace strings. ECID cannot be reset.",
      validationSchema: rule(
        (value) => value !== "ECID",
        "ECID is SDK-managed and cannot be reset.",
      ),
    }),
  ],
);

export default generateComponentFromForm(resetIdentityForm);
