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

import { beforeEach, describe, expect, it } from "vitest";
import createPersistentIdentity from "../../../../../src/core/identity/createPersistentIdentity.js";
import {
  validateSetIdentityOptions,
  validateResetIdentityOptions,
} from "../../../../../src/components/Identity/validatePersistentIdentityOptions.js";

describe("persistent identity", () => {
  let store;
  const set = (namespace, identities, onEventConflict = "replace") =>
    store.set(
      validateSetIdentityOptions({ namespace, identities, onEventConflict }),
    );
  const reset = (options = {}) =>
    store.reset(validateResetIdentityOptions(options).namespaces);

  beforeEach(() => {
    store = createPersistentIdentity();
  });

  it("replaces only the selected namespace and snapshots inputs/outputs", () => {
    const identities = [{ id: "old", namespace: { code: "CRMID" } }];
    set("CRMID", identities, "error");
    set("EMAIL", [{ id: "email" }]);
    identities[0].namespace.code = "mutated";
    expect(store.resolve().CRMID[0].namespace.code).toBe("CRMID");
    set("CRMID", [{ id: "new" }]);
    const snapshot = store.resolve();
    snapshot.CRMID[0].id = "mutated";
    expect(store.resolve()).toEqual({
      CRMID: [{ id: "new" }],
      EMAIL: [{ id: "email" }],
    });
    expect(store.resolve({ CRMID: [{ id: "event" }] }, "merge")).toEqual({
      CRMID: [{ id: "event" }],
      EMAIL: [{ id: "email" }],
    });
  });

  it("resets selected namespaces and rejects ECID atomically", () => {
    set("CRMID", [{ id: "customer" }]);
    set("EMAIL", []);
    expect(() => reset({ namespaces: ["CRMID", "ECID"] })).toThrow(/ECID/);
    expect(store.resolve().CRMID).toEqual([{ id: "customer" }]);
    reset({ namespaces: ["CRMID", "MISSING"] });
    expect(store.resolve()).toEqual({ EMAIL: [] });
    reset();
    reset();
    expect(store.resolve()).toBeUndefined();
  });

  it.each([
    { namespace: "ECID", identities: [] },
    { namespace: "", identities: [] },
    { namespace: "CRMID", identities: null },
    { namespace: "CRMID", identities: [null] },
    { namespace: "CRMID", identities: [{ primary: true }] },
    ...[-1, 0.1, null, Infinity, Number.MAX_SAFE_INTEGER + 1, "1"].map(
      (primaryPriority) => ({
        namespace: "CRMID",
        identities: [{ id: "id", primaryPriority }],
      }),
    ),
    { identityMap: { CRMID: [] } },
  ])("rejects invalid setter input %j", (options) => {
    expect(() => validateSetIdentityOptions(options)).toThrow();
  });

  it.each([
    null,
    { namespaces: null },
    { namespaces: [] },
    { namespaces: [""] },
    { namespaces: ["CRMID", "CRMID"] },
    { extra: true },
  ])("rejects invalid reset input %j", (options) => {
    expect(() => validateResetIdentityOptions(options)).toThrow();
  });

  it("whole-map overrides bypass policies and tied priorities, including empty maps", () => {
    set(
      "CRMID",
      [
        { id: "a", primaryPriority: 1 },
        { id: "b", primaryPriority: 1 },
      ],
      "error",
    );
    expect(() => store.resolve()).toThrow(/tied/);
    expect(store.resolve({ CRMID: [{ id: "c" }] }, "replace")).toBeUndefined();
    expect(store.resolve({}, "replace")).toBeUndefined();
    expect(store.resolve(undefined, "ignoreDefaults")).toBeUndefined();
    expect(store.resolve({ EMAIL: [] }, "ignoreDefaults")).toBeUndefined();
  });

  it("merges arrays by exact identity key, replacing entire duplicate entries", () => {
    set(
      "CRMID",
      [
        { id: "a", authenticatedState: "authenticated", primaryPriority: 20 },
        { id: "b", primaryPriority: 5 },
        { id: "b", primaryPriority: 10 },
        { xid: "a" },
        {},
      ],
      "merge",
    );
    const result = store.resolve(
      {
        CRMID: [
          { id: "a" },
          { id: "c" },
          { id: "c", authenticatedState: "ambiguous" },
          {},
        ],
      },
      "merge",
    );
    expect(result).toEqual({
      CRMID: [
        { id: "a", primary: false },
        { id: "b", primary: true },
        { xid: "a", primary: false },
        { primary: false },
        { id: "c", authenticatedState: "ambiguous", primary: false },
        { primary: false },
      ],
    });
  });

  it("error policy compares identity sets, not metadata/order, and rejects unmatchable entries", () => {
    set("CRMID", [{ id: "a", primaryPriority: 1 }, { id: "b" }], "error");
    expect(
      store.resolve(
        { CRMID: [{ id: "b" }, { id: "a", primary: true }] },
        "merge",
      ),
    ).toEqual({
      CRMID: [
        { id: "b", primary: false },
        { id: "a", primary: true },
      ],
    });
    expect(() => store.resolve({ CRMID: [{ id: "c" }] }, "merge")).toThrow(
      /conflict/,
    );
    expect(() => store.resolve({ CRMID: [] }, "merge")).toThrow(/conflict/);
    set("CRMID", [{}], "error");
    expect(() => store.resolve({ CRMID: [{}] }, "merge")).toThrow(/conflict/);
  });

  it("selects only surviving nominees, with explicit event primary taking precedence", () => {
    set("CRMID", [{ id: "a", primaryPriority: 100 }]);
    set("EMAIL", [{ id: "b", primaryPriority: 20 }]);
    expect(store.resolve().CRMID[0].primary).toBe(true);
    expect(store.resolve({ CRMID: [] }, "merge")).toEqual({
      CRMID: [],
      EMAIL: [{ id: "b", primary: true }],
    });
    expect(
      store.resolve({ OTHER: [{ id: "c", primary: true }] }, "merge"),
    ).toEqual({
      CRMID: [{ id: "a", primary: false }],
      EMAIL: [{ id: "b", primary: false }],
      OTHER: [{ id: "c", primary: true }],
    });
    expect(() =>
      store.resolve(
        {
          OTHER: [
            { id: "c", primary: true },
            { id: "d", primary: true },
          ],
        },
        "merge",
      ),
    ).toThrow(/multiple primary/);
  });

  it("handles zero priority, lower ties, and getters without generating primary flags", () => {
    set("CRMID", [
      { id: "first" },
      { id: "chosen", primaryPriority: 0 },
      { id: "tie", primaryPriority: 0 },
    ]);
    const snapshot = store.snapshot();
    expect(store.project(snapshot, ["CRMID", "MISSING"])).toEqual({
      identity: { CRMID: "chosen" },
      identityMap: {
        CRMID: [{ id: "first" }, { id: "chosen" }, { id: "tie" }],
      },
    });
    expect(() => store.resolve()).toThrow(/tied/);
    set("EMAIL", [{ id: "higher", primaryPriority: 1 }]);
    expect(store.resolve().EMAIL[0].primary).toBe(true);
    reset();
    expect(store.project(snapshot, ["CRMID"]).identity.CRMID).toBe("chosen");
  });
});
