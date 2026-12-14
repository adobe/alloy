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

import Ajv from "ajv-draft-04";
import addAJVFormats from "ajv-formats";
import { describe, expect, test } from "vitest";

import createExtensionManifest from "./createExtensionManifest.mjs";

/**
 * Validate extension settings against the configuration schema in the
 * manifest, the way Tags does when a user saves the extension configuration.
 * @param {object} settings
 * @returns {import("ajv").ErrorObject[] | null} The errors, or null if valid.
 */
const getConfigurationSchemaErrors = (settings) => {
  const manifest = createExtensionManifest({ version: "0.0.0" });
  const ajv = new Ajv({ schemaId: "auto", strict: false });
  addAJVFormats(ajv);
  ajv.validate(manifest.configuration.schema, settings);
  return ajv.errors;
};

describe("createExtensionManifest configuration schema", () => {
  test("accepts serverSideTimestamp in an instance's context", () => {
    const errors = getConfigurationSchemaErrors({
      instances: [
        {
          name: "alloy",
          edgeConfigId: "PR123",
          context: ["web", "device", "serverSideTimestamp"],
        },
      ],
    });

    expect(errors).toBeNull();
  });

  test("rejects an unknown context value", () => {
    const errors = getConfigurationSchemaErrors({
      instances: [
        {
          name: "alloy",
          edgeConfigId: "PR123",
          context: ["web", "notAContext"],
        },
      ],
    });

    expect(errors).not.toBeNull();
  });
});

describe("persistent identity action schemas", () => {
  const manifest = createExtensionManifest({ version: "0.0.0" });
  const isValid = (name, settings) => {
    const ajv = new Ajv({ strict: false });
    return ajv.validate(
      manifest.actions.find((action) => action.name === name).schema,
      { instanceName: "alloy", ...settings },
    );
  };
  const validSetter = {
    namespace: "CRMID",
    identities: [
      {
        id: "customer",
        xid: "cross-device",
        authenticatedState: "authenticated",
        namespace: { code: "metadata" },
        primaryPriority: 0,
      },
    ],
  };

  test.each(["replace", "merge", "error", "%policy%"])(
    "accepts setter entries and conflict policy %s",
    (onEventConflict) => {
      expect(isValid("set-identity", { ...validSetter, onEventConflict })).toBe(
        true,
      );
    },
  );

  test("accepts empty identity arrays and data element arrays", () => {
    for (const identities of [[], "%identities%"]) {
      expect(isValid("set-identity", { namespace: "CRMID", identities })).toBe(
        true,
      );
    }
  });

  test.each([
    { namespace: "ECID" },
    { namespace: "" },
    { identities: null },
    { identities: [{ primary: true }] },
    { identities: [{ primaryPriority: -1 }] },
    { identities: [{ primaryPriority: 0.5 }] },
    { identities: [{ primaryPriority: Number.MAX_SAFE_INTEGER + 1 }] },
    { identities: [{ primaryPriority: "100" }] },
    { onEventConflict: "ignoreDefaults" },
    { identityMapMode: "merge" },
    { identityMap: {} },
    { scope: "all" },
  ])("rejects invalid setter options %j", (overrides) => {
    expect(isValid("set-identity", { ...validSetter, ...overrides })).toBe(
      false,
    );
  });

  test("requires namespace and identities", () => {
    expect(isValid("set-identity", { namespace: "CRMID" })).toBe(false);
    expect(isValid("set-identity", { identities: [] })).toBe(false);
  });

  test.each([
    {},
    { namespaces: ["CRMID", "EMAIL"] },
    { namespaces: "%names%" },
  ])("accepts reset selection %j", (options) => {
    expect(isValid("reset-identity", options)).toBe(true);
  });

  test.each([
    { namespaces: [] },
    { namespaces: [""] },
    { namespaces: ["CRMID", "CRMID"] },
    { namespaces: ["ECID"] },
    { namespaces: ["CRMID", "ECID"] },
    { namespaces: null },
    { namespace: "CRMID" },
  ])("rejects invalid reset options %j", (options) => {
    expect(isValid("reset-identity", options)).toBe(false);
  });

  test.each(["replace", "merge", "ignoreDefaults", "%mode%"])(
    "accepts send event identity mode %s",
    (identityMapMode) => {
      expect(isValid("send-event", { identityMapMode })).toBe(true);
    },
  );

  test("rejects unknown modes and a top-level event identity map", () => {
    expect(isValid("send-event", { identityMapMode: "invalid" })).toBe(false);
    expect(isValid("send-event", { identityMap: {} })).toBe(false);
  });
});
