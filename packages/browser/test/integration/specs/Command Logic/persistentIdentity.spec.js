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

import { describe, test, expect } from "../../helpers/testsSetup/extend.js";
import {
  sendEventWithIdentityHandler,
  setConsentHandler,
} from "../../helpers/mswjs/handlers.js";
import config from "../../helpers/alloy/config.js";
import { appendLink, clickLink } from "../../helpers/utils/domHelpers.js";

describe("Persistent identity commands", () => {
  test("automatic click collection does not inherit persistent identities", async ({
    alloy,
    worker,
    networkRecorder,
  }) => {
    worker.use(sendEventWithIdentityHandler);
    await alloy("configure", {
      ...config,
      clickCollectionEnabled: true,
      clickCollection: { eventGroupingEnabled: false },
    });
    await alloy("setIdentity", {
      namespace: "CRMID",
      identities: [{ id: "customer", primaryPriority: 1 }],
    });
    const link = appendLink({
      id: "persistent-identity-click",
      href: "identity-test.html",
      text: "Identity test",
    });
    try {
      clickLink(link);
      const call = await networkRecorder.waitForCall(/v1\/interact/);
      expect(call.request.body.events[0].xdm.eventType).toBe(
        "web.webinteraction.linkClicks",
      );
      expect(call.request.body.events[0].xdm.identityMap).toBeUndefined();
    } finally {
      link.remove();
    }
  });

  test("snapshots persistent identity before waiting for consent", async ({
    alloy,
    worker,
    networkRecorder,
  }) => {
    worker.use(sendEventWithIdentityHandler, setConsentHandler);
    await alloy("configure", { ...config, defaultConsent: "pending" });
    await alloy("setIdentity", {
      namespace: "CRMID",
      identities: [{ id: "before", primaryPriority: 1 }],
    });
    const pending = alloy("sendEvent", { type: "queued" });
    await alloy("setIdentity", {
      namespace: "CRMID",
      identities: [{ id: "after", primaryPriority: 1 }],
    });
    await alloy("setConsent", {
      consent: [
        { standard: "Adobe", version: "1.0", value: { general: "in" } },
      ],
    });
    await pending;
    const call = await networkRecorder.findCall(/v1\/interact/);
    expect(call.request.body.events[0].xdm.identityMap).toEqual({
      CRMID: [{ id: "before", primary: true }],
    });
    expect(
      (await alloy("getIdentity", { namespaces: ["CRMID"] })).identity.CRMID,
    ).toBe("after");
  });
  test("sets, reads, composes, overrides, and resets namespaces without resetting ECID", async ({
    alloy,
    worker,
    networkRecorder,
  }) => {
    worker.use(sendEventWithIdentityHandler);
    const edgeCalls = () =>
      networkRecorder.calls.filter((call) => /\/v1\//.test(call.url));
    await alloy("configure", config);
    const stored = {
      namespace: "CRMID",
      identities: [{ id: "customer", primaryPriority: 100 }],
      onEventConflict: "error",
    };
    await alloy("setIdentity", stored);
    stored.identities[0].id = "mutated";
    await alloy("setIdentity", {
      namespace: "EMAIL",
      identities: [{ id: "email", primaryPriority: 50 }],
    });
    expect(
      await alloy("getIdentity", { namespaces: ["CRMID", "EMAIL", "MISSING"] }),
    ).toMatchObject({
      identity: { CRMID: "customer", EMAIL: "email", MISSING: null },
      identityMap: { CRMID: [{ id: "customer" }], EMAIL: [{ id: "email" }] },
    });
    expect(edgeCalls()).toHaveLength(0);

    await alloy("sendEvent", { type: "inherited" });
    const first = await networkRecorder.findCall(/v1\/interact/);
    expect(first.request.body.events[0].xdm.identityMap).toEqual({
      CRMID: [{ id: "customer", primary: true }],
      EMAIL: [{ id: "email", primary: false }],
    });
    const ecid = await alloy("getIdentity");
    const countBeforeConflict = edgeCalls().length;
    await expect(
      alloy("sendEvent", {
        identityMapMode: "merge",
        xdm: { identityMap: { CRMID: [{ id: "different" }] } },
      }),
    ).rejects.toThrow(/conflict/);
    expect(edgeCalls()).toHaveLength(countBeforeConflict);

    await alloy("sendEvent", {
      type: "replaced",
      identityMapMode: "replace",
      xdm: { identityMap: { OTHER: [{ id: "event" }] } },
    });
    await alloy("sendEvent", {
      type: "suppressed",
      identityMapMode: "ignoreDefaults",
    });
    const calls = await networkRecorder.findCalls(/v1\/interact/, {
      minCalls: 3,
    });
    const events = calls.flatMap((call) => call.request.body.events);
    expect(
      events.find(({ xdm }) => xdm.eventType === "replaced").xdm.identityMap,
    ).toEqual({ OTHER: [{ id: "event" }] });
    expect(
      events.find(({ xdm }) => xdm.eventType === "suppressed").xdm.identityMap,
    ).toBeUndefined();

    await expect(
      alloy("resetIdentity", { namespaces: ["CRMID", "ECID"] }),
    ).rejects.toThrow(/ECID/);
    expect(
      (await alloy("getIdentity", { namespaces: ["CRMID"] })).identity.CRMID,
    ).toBe("customer");
    await alloy("resetIdentity", { namespaces: ["CRMID"] });
    expect(
      (await alloy("getIdentity", { namespaces: ["CRMID", "EMAIL"] })).identity,
    ).toEqual({ CRMID: null, EMAIL: "email" });
    await alloy("resetIdentity");
    expect((await alloy("getIdentity")).identity).toEqual(ecid.identity);
    expect(
      (await alloy("getIdentity", { namespaces: ["EMAIL"] })).identity.EMAIL,
    ).toBeNull();
  });

  test("the final callback can remove persistent identities without restoring them", async ({
    alloy,
    worker,
    networkRecorder,
  }) => {
    worker.use(sendEventWithIdentityHandler);
    const seen = [];
    await alloy("configure", {
      ...config,
      onBeforeEventSend: ({ xdm }) => {
        seen.push(xdm.identityMap);
        delete xdm.identityMap;
      },
    });
    await alloy("setIdentity", {
      namespace: "CRMID",
      identities: [{ id: "customer", primaryPriority: 1 }],
    });
    await alloy("sendEvent");
    expect(seen).toEqual([{ CRMID: [{ id: "customer", primary: true }] }]);
    const call = await networkRecorder.findCall(/v1\/interact/);
    expect(call.request.body.events[0].xdm.identityMap).toBeUndefined();
    expect(
      (await alloy("getIdentity", { namespaces: ["CRMID"] })).identity.CRMID,
    ).toBe("customer");
  });
});
