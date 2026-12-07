/*
Copyright 2019 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import {
  isEmptyObject,
  deepAssign,
  isNonEmptyArray,
  deduplicateArray,
} from "../utils/index.js";
import type { Event, OnBeforeEventSend } from "./types.js";
import clone from "../utils/clone.js";
import type { IdentityMap } from "./identity/createPersistentIdentity.js";

type Content = Record<string, unknown>;

interface Proposition {
  id?: unknown;
  scope?: unknown;
}

interface EventXdm {
  _experience?: { decisioning?: { propositions?: unknown } };
  web?: { webPageDetails?: { viewName?: string } };
  identityMap?: unknown;
  [key: string]: unknown;
}

const getXdmPropositions = (xdm: EventXdm | undefined): Proposition[] => {
  return xdm &&
    xdm._experience &&
    xdm._experience.decisioning &&
    isNonEmptyArray(xdm._experience.decisioning.propositions)
    ? // isNonEmptyArray only narrows to unknown[]; XDM propositions are Proposition objects.
      (xdm._experience.decisioning.propositions as Proposition[])
    : [];
};

export default (): Event => {
  const content: { xdm?: EventXdm; data?: Content; [key: string]: unknown } =
    {};
  const createdAt = Date.now();
  let userXdm: EventXdm | undefined;
  let userData: Content | undefined;
  let resolvedIdentityMap: IdentityMap | undefined;
  let documentMayUnload = false;
  let isFinalized = false;
  let shouldSendEvent = true;

  const throwIfEventFinalized = (methodName: string) => {
    if (isFinalized) {
      throw new Error(
        `${methodName} cannot be called after event is finalized.`,
      );
    }
  };

  const event: Event = {
    hasQuery() {
      return Object.prototype.hasOwnProperty.call(this.getContent(), "query");
    },
    getContent() {
      const currentContent: Content = JSON.parse(JSON.stringify(content));
      if (isFinalized && resolvedIdentityMap) {
        return currentContent;
      }

      if (userXdm) {
        deepAssign(currentContent, { xdm: userXdm });
      }
      if (resolvedIdentityMap && !isFinalized) {
        const xdm = (currentContent.xdm || {}) as EventXdm;
        xdm.identityMap = clone(resolvedIdentityMap);
        currentContent.xdm = xdm;
      }

      if (userData) {
        deepAssign(currentContent, { data: userData });
      }

      return currentContent;
    },
    setUserXdm(value) {
      throwIfEventFinalized("setUserXdm");
      userXdm = value;
    },
    setUserData(value) {
      throwIfEventFinalized("setUserData");
      userData = value;
    },
    setResolvedIdentityMap(value) {
      throwIfEventFinalized("setResolvedIdentityMap");
      resolvedIdentityMap = clone(value);
    },
    mergeXdm(xdm) {
      throwIfEventFinalized("mergeXdm");
      if (xdm) {
        deepAssign(content, { xdm });
      }
    },
    mergeData(data) {
      throwIfEventFinalized("mergeData");
      if (data) {
        deepAssign(content, { data });
      }
    },
    mergeMeta(meta) {
      throwIfEventFinalized("mergeMeta");
      if (meta) {
        deepAssign(content, { meta });
      }
    },
    mergeQuery(query) {
      throwIfEventFinalized("mergeQuery");
      if (query) {
        deepAssign(content, { query });
      }
    },
    documentMayUnload() {
      documentMayUnload = true;
    },
    finalize(onBeforeEventSend) {
      if (isFinalized) {
        return;
      }

      const newPropositions = deduplicateArray(
        [...getXdmPropositions(userXdm), ...getXdmPropositions(content.xdm)],
        // deduplicateArray only checks truthiness; the && chain yields non-booleans.
        (a, b) =>
          (a === b ||
            (a.id &&
              b.id &&
              a.id === b.id &&
              a.scope &&
              b.scope &&
              a.scope === b.scope)) as boolean,
      );
      if (userXdm) {
        this.mergeXdm(userXdm);
      }
      if (resolvedIdentityMap) {
        content.xdm = content.xdm || {};
        content.xdm.identityMap = clone(resolvedIdentityMap);
      }
      if (newPropositions.length > 0) {
        // Non-empty propositions imply content.xdm was merged above with this path.
        content.xdm!._experience!.decisioning!.propositions = newPropositions;
      }

      if (userData) {
        event.mergeData(userData);
      }

      // the event should already be considered finalized in case onBeforeEventSend throws an error
      isFinalized = true;

      if (onBeforeEventSend) {
        // assume that the onBeforeEventSend callback will fail (in-case of an error)
        shouldSendEvent = false;

        // this allows the user to replace the xdm and data properties
        // on the object passed to the callback
        const tempContent: Parameters<OnBeforeEventSend>[0] = {
          xdm: content.xdm || {},
          data: content.data || {},
        };

        const result = onBeforeEventSend(tempContent);

        shouldSendEvent = result !== false;

        content.xdm = tempContent.xdm || {};
        content.data = tempContent.data || {};

        if (isEmptyObject(content.xdm)) {
          delete content.xdm;
        }

        if (isEmptyObject(content.data)) {
          delete content.data;
        }
      }
    },
    getDocumentMayUnload() {
      return documentMayUnload;
    },
    getCreatedAt() {
      return createdAt;
    },
    isEmpty() {
      return (
        isEmptyObject(content) &&
        (!userXdm || isEmptyObject(userXdm)) &&
        (!userData || isEmptyObject(userData))
      );
    },
    shouldSend() {
      return shouldSendEvent;
    },
    getViewName() {
      if (!userXdm || !userXdm.web || !userXdm.web.webPageDetails) {
        return undefined;
      }

      return userXdm.web.webPageDetails.viewName;
    },
    getUserIdentityMap() {
      return userXdm?.identityMap;
    },
    toJSON() {
      if (!isFinalized) {
        throw new Error("toJSON called before finalize");
      }

      return content;
    },
  };

  return event;
};
