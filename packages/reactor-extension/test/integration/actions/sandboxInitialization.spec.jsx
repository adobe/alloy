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

import { afterEach, beforeEach, describe, it, vi } from "vitest";
import useView from "../helpers/useView";
import loadEntryView from "../helpers/entryView";
import field from "../helpers/field";
import SendEventView from "../../../src/view/actions/sendEventView";
import ApplyResponseView from "../../../src/view/actions/applyResponseView";

vi.mock("../../../src/view/render", async () => ({
  default: (await import("../helpers/entryView")).captureRender,
}));

const RedirectWithIdentityView = await loadEntryView(
  () => import("../../../src/view/actions/redirectWithIdentity"),
);
const SendPushSubscriptionView = await loadEntryView(
  () => import("../../../src/view/actions/sendPushSubscription"),
);
const SendStreamingMediaEventView = await loadEntryView(
  () => import("../../../src/view/actions/sendStreamingMediaEvent"),
);

describe.each([
  ["Send event", SendEventView, "instanceNamePicker"],
  ["Apply response", ApplyResponseView, "instanceNameField"],
  ["Redirect with identity", RedirectWithIdentityView, "instanceNamePicker"],
  ["Send push subscription", SendPushSubscriptionView, "instanceNamePicker"],
  [
    "Send streaming media event",
    SendStreamingMediaEventView,
    "instanceNamePicker",
  ],
])("%s sandbox initialization", (_, View, pickerTestId) => {
  let view;
  let driver;
  let cleanup;

  beforeEach(async () => {
    ({ view, driver, cleanup } = await useView(View));
  });
  afterEach(() => cleanup());

  it.each([undefined, {}, { instances: [] }])(
    "loads with no configured instances: %j",
    async (extensionSettings) => {
      await driver.init({ extensionSettings, settings: {} });
      await field(view.getByTestId(pickerTestId)).expectDisabled();
      await driver
        .expectSettings(({ instanceName }) => instanceName)
        .toBeUndefined();
    },
  );
});
