/*
Copyright 2023 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import appendIdentityToUrlOptionsValidator from "./appendIdentityToUrl/appendIdentityToUrlOptionsValidator.js";
import ecidNamespace from "../../constants/ecidNamespace.js";
import coreNamespace from "../../constants/coreNamespace.js";
import {
  validateResetIdentityOptions,
  validateSetIdentityOptions,
} from "./validatePersistentIdentityOptions.js";
import type {
  ComponentTools,
  Config,
  Logger,
  Response,
  SetIdentityOptions,
} from "../../core/types.js";
import type { Request, RequestPayload } from "../../utils/request/types.js";
import type { GetIdentityOptions } from "./getIdentity/createGetIdentity.js";
import type { ValidatedGetIdentityOptions } from "./getIdentity/createGetIdentityOptionsValidator.js";
import type { RequestCallbacks } from "./injectAwaitIdentityCookie.js";

export interface AppendIdentityToUrlOptions extends GetIdentityOptions {
  url: string;
}

export interface CreateComponentOptions {
  addEcidQueryToPayload: (payload: RequestPayload) => void;
  addQueryStringIdentityToPayload: (payload: RequestPayload) => void;
  ensureSingleIdentity: (
    options: RequestCallbacks & { request: Request },
  ) => Promise<void>;
  setLegacyEcid: (ecid: string) => void;
  handleResponseForIdSyncs: (response: Response) => void;
  getNamespacesFromResponse: (response: Response) => Record<string, string>;
  getIdentity: (options?: GetIdentityOptions) => Promise<unknown>;
  consent: Pick<ComponentTools["consent"], "awaitConsent" | "withConsent">;
  appendIdentityToUrl: (ecid: string, url: string) => string;
  logger: Logger;
  identity: Pick<
    ComponentTools["identity"],
    "getEcidFromCookie" | "setIdentityAcquired"
  >;
  getIdentityOptionsValidator: (
    options: unknown,
  ) => ValidatedGetIdentityOptions;
  persistentIdentity: ComponentTools["persistentIdentity"];
  /** Passed by the component but not read. */
  config?: Config;
}

export default ({
  addEcidQueryToPayload,
  addQueryStringIdentityToPayload,
  ensureSingleIdentity,
  setLegacyEcid,
  handleResponseForIdSyncs,
  getNamespacesFromResponse,
  getIdentity,
  consent,
  appendIdentityToUrl,
  logger,
  identity,
  getIdentityOptionsValidator,
  persistentIdentity,
}: CreateComponentOptions) => {
  let namespaces: Record<string, string> | undefined;
  let edge: Record<string, unknown> = {};
  return {
    lifecycle: {
      onBeforeRequest({
        request,
        onResponse,
        onRequestFailure,
      }: RequestCallbacks & { request: Request }) {
        // Querying the ECID on every request to be able to set the legacy cookie, and make it
        // available for the `getIdentity` command.
        addEcidQueryToPayload(request.getPayload());
        addQueryStringIdentityToPayload(request.getPayload());
        return ensureSingleIdentity({ request, onResponse, onRequestFailure });
      },
      onResponse({ response }: { response: Response }) {
        const newNamespaces = getNamespacesFromResponse(response);
        if (
          (!namespaces || !namespaces[ecidNamespace]) &&
          newNamespaces &&
          newNamespaces[ecidNamespace]
        ) {
          // Only data collection calls will have an ECID in the response.
          // https://jira.corp.adobe.com/browse/EXEG-1234
          setLegacyEcid(newNamespaces[ecidNamespace]);
        }

        if (newNamespaces && Object.keys(newNamespaces).length > 0) {
          namespaces = { ...namespaces, ...newNamespaces };
        }
        // For sendBeacon requests, getEdge() will return {}, so we are using assign here
        // so that sendBeacon requests don't override the edge info from before.
        edge = { ...edge, ...response.getEdge() };

        if (identity.getEcidFromCookie()) {
          identity.setIdentityAcquired();
        }

        return handleResponseForIdSyncs(response);
      },
    },
    commands: {
      setIdentity: {
        optionsValidator: validateSetIdentityOptions,
        run: (options: SetIdentityOptions) => {
          persistentIdentity.set(options);
        },
      },
      resetIdentity: {
        optionsValidator: validateResetIdentityOptions,
        run: (options: { namespaces?: string[] }) => {
          persistentIdentity.reset(options.namespaces);
        },
      },
      getIdentity: {
        optionsValidator: getIdentityOptionsValidator,
        run: (options: ValidatedGetIdentityOptions) => {
          const { namespaces: requestedNamespaces } = options;
          const snapshot = persistentIdentity.snapshot();
          const stored = persistentIdentity.project(
            snapshot,
            requestedNamespaces,
          );
          return consent
            .awaitConsent()
            .then(() => {
              const ecidFromCookie = identity.getEcidFromCookie();
              if (
                ecidFromCookie &&
                requestedNamespaces.includes(ecidNamespace) &&
                !namespaces?.[ecidNamespace]
              ) {
                if (!namespaces) {
                  namespaces = {};
                }
                namespaces[ecidNamespace] = ecidFromCookie;
              }
              const unresolved = requestedNamespaces.filter(
                (namespace) =>
                  (namespace === ecidNamespace ||
                    namespace === coreNamespace) &&
                  !snapshot.has(namespace) &&
                  !namespaces?.[namespace],
              );
              if (unresolved.length > 0) {
                return getIdentity({ ...options, namespaces: unresolved });
              }
              return undefined;
            })
            .then(() => {
              return {
                identity: Object.fromEntries(
                  requestedNamespaces.map((namespace) => [
                    namespace,
                    snapshot.has(namespace)
                      ? stored.identity[namespace]
                      : namespace === ecidNamespace ||
                          namespace === coreNamespace
                        ? namespaces?.[namespace] || null
                        : null,
                  ]),
                ),
                identityMap: Object.fromEntries(
                  requestedNamespaces.flatMap((namespace) => {
                    if (snapshot.has(namespace)) {
                      return [[namespace, stored.identityMap[namespace]]];
                    }
                    const value =
                      namespace === ecidNamespace || namespace === coreNamespace
                        ? namespaces?.[namespace]
                        : undefined;
                    return value ? [[namespace, [{ id: value }]]] : [];
                  }),
                ),
                edge,
              };
            });
        },
      },
      appendIdentityToUrl: {
        optionsValidator: appendIdentityToUrlOptionsValidator,
        run: (options: AppendIdentityToUrlOptions) => {
          return consent
            .withConsent()
            .then(() => {
              if (namespaces?.[ecidNamespace]) {
                return undefined;
              }
              const ecidFromCookie = identity.getEcidFromCookie();
              if (ecidFromCookie) {
                if (!namespaces) {
                  namespaces = {};
                }
                namespaces[ecidNamespace] = ecidFromCookie;
                return undefined;
              }
              return getIdentity(options);
            })
            .then(() => {
              return {
                url: appendIdentityToUrl(
                  // Set above from the cookie, or by onResponse when getIdentity resolved.
                  namespaces![ecidNamespace],
                  options.url,
                ),
              };
            })
            .catch((error: Error) => {
              logger.warn(`Unable to append identity to url. ${error.message}`);
              return options;
            });
        },
      },
    },
  };
};
