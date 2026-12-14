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
import textField from "../forms/textField";
import numberField from "../forms/numberField";
import objectArray from "../forms/objectArray";
import radioGroup from "../forms/radioGroup";
import generateComponentFromForm from "../forms/generateComponentFromForm";
import { all, isEmpty, parentOf, rule } from "../forms/validation";

const identityEntry = form(
  {
    wrapGetInitialValues:
      (getInitialValues) =>
      ({ initInfo }) =>
        getInitialValues({
          initInfo: {
            ...initInfo,
            settings: {
              ...initInfo.settings,
              namespaceCode: initInfo.settings?.namespace?.code,
            },
          },
        }),
    wrapGetSettings:
      (getSettings) =>
      ({ values }) => {
        const { namespaceCode, primaryPriority, ...settings } = getSettings({
          values,
        });
        if (namespaceCode) {
          settings.namespace = { code: namespaceCode };
        }
        if (primaryPriority !== undefined) {
          settings.primaryPriority = primaryPriority;
        }
        return settings;
      },
    wrapGetValidationShape: (getValidationShape) => (options) => {
      const validationShape = getValidationShape(options);
      return {
        ...validationShape,
        primaryPriority: all(
          validationShape.primaryPriority,
          rule(
            (value, ctx) =>
              parentOf(ctx).primaryPriorityInputMethod !== "number" ||
              isEmpty(value) ||
              (Number.isSafeInteger(value) && value >= 0),
            "Primary priority must be a non-negative safe integer.",
          ),
        ),
      };
    },
  },
  [
    textField({ name: "id", label: "ID" }),
    textField({ name: "xid", label: "XID" }),
    radioGroup({
      name: "authenticatedState",
      label: "Authenticated state",
      defaultValue: "unspecified",
      items: [
        { value: "unspecified", label: "Unspecified" },
        { value: "ambiguous", label: "Ambiguous" },
        { value: "authenticated", label: "Authenticated" },
        { value: "loggedOut", label: "Logged out" },
      ],
    }),
    textField({
      name: "namespaceCode",
      label: "Namespace metadata code",
      description:
        "Optional identity metadata. This does not change the namespace where the identity is stored.",
    }),
    numberField({
      name: "primaryPriority",
      label: "Primary priority",
      description:
        "Optional non-negative safe integer. Higher priorities are preferred when selecting the event's primary identity. Leave blank to make no nomination.",
      dataElementDescription:
        "Provide a data element that resolves to a non-negative safe integer.",
    }),
  ],
);

const setIdentityForm = form(
  {
    wrapGetSettings:
      (getSettings) =>
      ({ values }) => ({
        identities: [],
        ...getSettings({ values }),
      }),
  },
  [
    instancePicker({ name: "instanceName" }),
    textField({
      name: "namespace",
      label: "Namespace",
      isRequired: true,
      description:
        "Replace the stored identities for this namespace only. ECID is SDK-managed and cannot be set. Identities last only for this configured SDK instance.",
      validationSchemaBase: rule(
        (value) => value !== "ECID",
        "ECID is SDK-managed and cannot be set.",
      ),
    }),
    objectArray(
      {
        name: "identities",
        label: "Identities",
        singularLabel: "Identity",
        dataElementDescription:
          "Provide an array of identity entries with optional id, xid, authenticatedState, namespace metadata, and primaryPriority. Boolean primary is not supported. An empty array stores an empty namespace.",
      },
      [identityEntry],
    ),
    radioGroup({
      name: "onEventConflict",
      label: "On event conflict",
      defaultValue: "replace",
      dataElementDescription:
        "Provide a data element that resolves to replace, merge, or error.",
      description:
        "Applies only when an event package includes an identity map and uses merge mode. Merging identities can link different people or cause ingestion conflicts. Reset stored identities before switching accounts.",
      items: [
        { value: "replace", label: "Replace with the event's namespace" },
        { value: "merge", label: "Merge identity arrays" },
        { value: "error", label: "Reject different identity sets" },
      ],
    }),
  ],
);

export default generateComponentFromForm(setIdentityForm);
