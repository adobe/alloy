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

import {
  arrayOf,
  enumOf,
  number,
  objectOf,
  string,
} from "../../utils/validation/index.js";
import { identityEntrySchema } from "../../utils/validateIdentityMap.js";
import type { SetIdentityOptions } from "../../core/types.js";

export const namespaceList = arrayOf(string().nonEmpty().required())
  .nonEmpty()
  .uniqueItems();

const setValidator = objectOf({
  namespace: string().nonEmpty().required(),
  identities: arrayOf(
    objectOf({
      ...identityEntrySchema,
      primaryPriority: number()
        .maximum(Number.MAX_SAFE_INTEGER)
        .integer()
        .minimum(0),
    })
      .noUnknownFields()
      .required(),
  ).required(),
  onEventConflict: enumOf("replace", "merge", "error").default("replace"),
})
  .noUnknownFields()
  .required();

const resetValidator = objectOf({
  namespaces: namespaceList,
})
  .noUnknownFields()
  .required();

const rejectEcid = (namespaces: string[]) => {
  if (namespaces.includes("ECID")) {
    throw new Error("The ECID namespace cannot be set or reset.");
  }
};

export const validateSetIdentityOptions = (
  options: unknown,
): SetIdentityOptions => {
  const validated = setValidator(options) as SetIdentityOptions;
  rejectEcid([validated.namespace]);
  // Optional validators accept null, but a supplied priority must be an integer.
  validated.identities.forEach((entry) => {
    if (
      entry.primaryPriority !== undefined &&
      !Number.isSafeInteger(entry.primaryPriority)
    ) {
      throw new Error("primaryPriority must be a non-negative safe integer.");
    }
  });
  return validated;
};

export const validateResetIdentityOptions = (
  options: unknown,
): { namespaces?: string[] } => {
  const validated = resetValidator(options) as { namespaces?: string[] };
  if (validated.namespaces === null) {
    throw new Error("namespaces must be a non-empty array.");
  }
  rejectEcid(validated.namespaces || []);
  return validated;
};
