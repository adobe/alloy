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

import { createInstance, createCustomInstance } from "@adobe/alloy-node";

type IsAny<T> = 0 extends 1 & T ? true : false;
type ExpectFalse<T extends false> = T;

const instance = createInstance();
const customInstance = createCustomInstance();
const request = instance.forRequest();
const customRequest = customInstance.forRequest();

export type RequestIsTyped = ExpectFalse<IsAny<typeof request>>;
export type RequestSetterIsTyped = ExpectFalse<
  IsAny<typeof request.setIdentity>
>;
export type RequestResetterIsTyped = ExpectFalse<
  IsAny<typeof request.resetIdentity>
>;

for (const handle of [instance, customInstance, request, customRequest]) {
  const setResult: Promise<unknown> = handle.setIdentity({
    namespace: "CRMID",
    identities: [{ id: "customer", primaryPriority: 100 }],
    onEventConflict: "merge",
  });
  const resetResult: Promise<unknown> = handle.resetIdentity({
    namespaces: ["CRMID"],
  });
  const resetAllResult: Promise<unknown> = handle.resetIdentity();
  void [setResult, resetResult, resetAllResult];

  // @ts-expect-error Unknown commands must not be accepted through an index signature.
  handle.unknownCommand();
}
