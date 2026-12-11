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

import clone from "../../utils/clone.js";

export interface IdentityEntry {
  id?: string;
  xid?: string;
  namespace?: { code?: string };
  authenticatedState?: string;
  primary?: boolean;
}

export interface PersistentIdentityEntry extends Omit<
  IdentityEntry,
  "primary"
> {
  primaryPriority?: number;
}

export type IdentityMap = Record<string, IdentityEntry[]>;
export type IdentityMapMode = "replace" | "merge" | "ignoreDefaults";
export interface SetIdentityOptions {
  namespace: string;
  identities: PersistentIdentityEntry[];
  onEventConflict: "replace" | "merge" | "error";
}

const getKey = ({ id, xid }: IdentityEntry): string | undefined =>
  id === undefined && xid === undefined
    ? undefined
    : JSON.stringify([id !== undefined, id, xid !== undefined, xid]);

const stripPriority = ({
  primaryPriority: _priority,
  ...entry
}: PersistentIdentityEntry): IdentityEntry => entry;

const union = <T extends IdentityEntry>(entries: T[]): T[] => {
  const result: T[] = [];
  const indexes = new Map<string, number>();
  entries.forEach((entry) => {
    const key = getKey(entry);
    const index = key === undefined ? undefined : indexes.get(key);
    if (index !== undefined) {
      result[index] = entry;
    } else {
      if (key !== undefined) {
        indexes.set(key, result.length);
      }
      result.push(entry);
    }
  });
  return result;
};

const sameIdentities = (left: IdentityEntry[], right: IdentityEntry[]) => {
  const leftKeys = new Set(left.map(getKey));
  const rightKeys = new Set(right.map(getKey));
  return (
    !leftKeys.has(undefined) &&
    !rightKeys.has(undefined) &&
    leftKeys.size === rightKeys.size &&
    [...leftKeys].every((key) => rightKeys.has(key))
  );
};

const createPersistentIdentity = () => {
  const namespaces = new Map<string, SetIdentityOptions>();

  return {
    set(options: SetIdentityOptions) {
      namespaces.set(options.namespace, clone(options));
    },
    reset(requestedNamespaces?: string[]) {
      if (requestedNamespaces) {
        requestedNamespaces.forEach((namespace) =>
          namespaces.delete(namespace),
        );
      } else {
        namespaces.clear();
      }
    },
    snapshot() {
      return new Map(
        [...namespaces].map(([namespace, options]) => [
          namespace,
          clone(options),
        ]),
      );
    },
    project(
      snapshot: Map<string, SetIdentityOptions>,
      requestedNamespaces: string[],
    ) {
      const identity = new Map<string, string | null>();
      const identityMap = new Map<string, IdentityEntry[]>();
      requestedNamespaces.forEach((namespace) => {
        const stored = snapshot.get(namespace);
        if (!stored) {
          return;
        }
        let selected = stored.identities[0];
        stored.identities.forEach((entry) => {
          if (
            entry.primaryPriority !== undefined &&
            (selected?.primaryPriority === undefined ||
              entry.primaryPriority > selected.primaryPriority)
          ) {
            selected = entry;
          }
        });
        identity.set(namespace, selected?.id ?? null);
        identityMap.set(namespace, stored.identities.map(stripPriority));
      });
      return {
        identity: Object.fromEntries(identity),
        identityMap: Object.fromEntries(identityMap),
      };
    },
    resolve(
      eventMap?: IdentityMap,
      mode: IdentityMapMode = "replace",
    ): IdentityMap | undefined {
      if (
        mode === "ignoreDefaults" ||
        (eventMap !== undefined && mode === "replace") ||
        namespaces.size === 0
      ) {
        return undefined;
      }

      type Candidate = IdentityEntry & { primaryPriority?: number };
      const resolved = new Map<string, Candidate[]>();
      namespaces.forEach(({ identities }, namespace) => {
        resolved.set(namespace, clone(identities));
      });
      Object.entries(eventMap || {}).forEach(([namespace, entries]) => {
        const stored = namespaces.get(namespace);
        const eventEntries = clone(entries);
        if (stored?.onEventConflict === "merge") {
          resolved.set(
            namespace,
            union([...(resolved.get(namespace) || []), ...eventEntries]),
          );
        } else {
          if (
            stored?.onEventConflict === "error" &&
            !sameIdentities(stored.identities, entries)
          ) {
            throw new Error(`Identity conflict for namespace "${namespace}".`);
          }
          resolved.set(namespace, eventEntries);
        }
      });

      const entries = [...resolved.values()].flat();
      const explicitPrimaries = entries.filter(
        (entry) => entry.primary === true,
      );
      if (explicitPrimaries.length > 1) {
        throw new Error(
          "The composed identity map contains multiple primary identities.",
        );
      }
      let winner = explicitPrimaries[0];
      if (!winner) {
        const nominated = entries.filter(
          (entry) => entry.primaryPriority !== undefined,
        );
        const highest = Math.max(
          ...nominated.map((entry) => entry.primaryPriority!),
        );
        const winners = nominated.filter(
          (entry) => entry.primaryPriority === highest,
        );
        if (winners.length > 1) {
          throw new Error(
            "The composed identity map has a tied highest primaryPriority.",
          );
        }
        [winner] = winners;
      }
      return Object.fromEntries(
        [...resolved].map(([namespace, identities]) => [
          namespace,
          identities.map((entry) => ({
            ...stripPriority(entry),
            ...(winner ? { primary: entry === winner } : {}),
          })),
        ]),
      );
    },
  };
};

export default createPersistentIdentity;
export type PersistentIdentity = ReturnType<typeof createPersistentIdentity>;
