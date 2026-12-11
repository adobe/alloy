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

/** @import { NetworkService, StorageService, CookieService, RuntimeService, LegacyService, GlobalsService } from "@adobe/alloy-core/services" */
/** @import { Logger } from "@adobe/alloy-core/core/types.js" */

import {
  createCustomInstance as createCoreCustomInstance,
  createCoreConfigs,
  createGetImsAccessToken,
} from "@adobe/alloy-core";
import { DEFAULT_IMS_HOST } from "@adobe/alloy-core/constants/domain.js";
import createNodePlatformServices from "./services/createNodePlatformServices.js";
import * as allRequiredComponents from "./components/requiredComponentCreators.js";

/** @import { NodeRequestLike } from "./services/createNodePlatformServices.js" */

/**
 * @typedef {Object} PlatformServiceOverrides
 * @property {(logger: Logger) => NetworkService} [network]
 * @property {StorageService} [storage]
 * @property {CookieService} [cookie]
 * @property {RuntimeService} [runtime]
 * @property {LegacyService} [legacy]
 * @property {GlobalsService} [globals]
 */

/**
 * @typedef {(commandName: string, options?: Record<string, unknown>) => Promise<any>} ExecuteCommand
 */

// Everything but `configure`: available directly on a top-level instance and
// on every bound handle returned by forRequest() (which is configured for
// you). Kept in sync with core's required components (DataCollector,
// Identity, LibraryInfo) — grows as Node picks up optional components.
const COMMAND_NAMES = /** @type {const} */ ([
  "setDebug",
  "sendEvent",
  "applyResponse",
  "getIdentity",
  "setIdentity",
  "resetIdentity",
  "appendIdentityToUrl",
  "getLibraryInfo",
  "setConsent",
]);

/**
 * @typedef {typeof COMMAND_NAMES[number]} CommandName
 * @typedef {(options?: Record<string, unknown>) => Promise<any>} BoundCommand
 * @typedef {Record<CommandName, BoundCommand>} BoundCommandMethods
 */

/**
 * @param {ExecuteCommand} executeCommand
 * @returns {BoundCommandMethods}
 */
const bindCommandMethods = (executeCommand) => {
  return /** @type {BoundCommandMethods} */ (
    Object.fromEntries(
      COMMAND_NAMES.map((commandName) => [
        commandName,
        /** @type {BoundCommand} */
        (options) => executeCommand(commandName, options),
      ]),
    )
  );
};

/**
 * Node entrypoint's method-based wrapper around core's string-command
 * dispatcher. Unlike the browser bundle, there's no pre-load stub queue to
 * keep call syntax uniform for, so real methods give better discoverability
 * and typo-safety than `alloy("commandName", options)`.
 *
 * @param {Object} [params]
 * @param {string} [params.name]
 * @param {Array<Object>} [params.monitors]
 * @param {Array<Function>} [params.components]
 * @param {PlatformServiceOverrides} [params.platformServices]
 */
const createNodeAlloy = ({
  name,
  monitors,
  components = [],
  platformServices = {},
} = {}) => {
  // Mirrors packages/browser/src/index.js: components a consumer can't opt
  // out of (currently just Context), prepended to whatever they passed in.
  const allComponents = [
    ...Object.values(allRequiredComponents),
    ...components,
  ];

  const executeCommand = createCoreCustomInstance(
    { name, monitors, components: allComponents },
    () => createNodePlatformServices(platformServices),
    createCoreConfigs(),
  );

  /** @type {Record<string, unknown> | undefined} */
  let capturedConfig;
  // Built once, after configure() resolves, and shared across every
  // forRequest() call — see createGetImsAccessToken's docs for why.
  /** @type {ReturnType<typeof createGetImsAccessToken> | undefined} */
  let sharedGetImsAccessToken;

  /**
   * A handle scoped to a single request, backed by its own fresh instance
   * reconfigured with this instance's config plus `requestOverrides`
   * layered on top of its platformServices. Requires `configure()` to have
   * already resolved on this instance.
   *
   * A fresh instance (not just a swapped `cookie`) is required because
   * Identity caches its resolved ECID in a plain closure for the life of
   * the instance — reusing one across requests would leak identity between
   * visitors regardless of which cookie jar was passed in.
   *
   * For the same reason, `cookie`/`storage` never fall back to this
   * instance's own platformServices; only the stateless
   * `network`/`runtime`/`legacy`/`globals` slots do.
   *
   * `request` (any object with a `headers` property — a Node
   * `IncomingMessage`, an Express `req`, a fetch `Request`, etc.) is the
   * real incoming request this call is proxying, used to forward the
   * visitor's real headers to Edge Network and populate
   * `web.webPageDetails.URL` (see components/context.js).
   *
   * @param {PlatformServiceOverrides & { request?: NodeRequestLike }} [requestOverrides]
   */
  const forRequest = (requestOverrides = {}) => {
    if (!capturedConfig) {
      throw new Error(
        "forRequest() can only be called after configure() has resolved.",
      );
    }
    const { request, ...requestPlatformServices } = requestOverrides;
    const { cookie, storage, ...sharedPlatformServices } = platformServices;
    const requestExecuteCommand = createCoreCustomInstance(
      { name, monitors, components: allComponents },
      () =>
        createNodePlatformServices({
          ...sharedPlatformServices,
          ...requestPlatformServices,
          request,
        }),
      // Fresh validators per request: orgId/datastreamId are being
      // reconfigured with the exact same values on purpose here, once per
      // request, so they must not be checked for uniqueness against every
      // other request this process has ever handled.
      createCoreConfigs(),
      sharedGetImsAccessToken,
    );
    requestExecuteCommand("configure", capturedConfig);
    return bindCommandMethods(requestExecuteCommand);
  };

  return {
    ...bindCommandMethods(executeCommand),
    /** @param {Record<string, unknown>} options */
    configure(options) {
      if (options.defaultConsent === "pending") {
        return Promise.reject(
          new Error(
            '@adobe/alloy-node does not support defaultConsent: "pending" — ' +
              "Node has no cross-request session to hold a pending decision " +
              'in (unlike a long-lived browser page). Use "in" or "out", and ' +
              "gate calling sendEvent()/setConsent() on your own persisted " +
              "consent decision instead.",
          ),
        );
      }

      // Node runs in a trusted, client-controlled environment, so
      // authenticating is required here, unlike the browser bundle's
      // optional opt-in.
      if (!options.edgeCredentials) {
        return Promise.reject(
          new Error(
            "@adobe/alloy-node requires edgeCredentials. See the README for " +
              "how to obtain OAuth Server-to-Server credentials from the " +
              "Adobe Developer Console.",
          ),
        );
      }

      // Only capture the config once configure() has actually succeeded —
      // if it rejects (invalid config), capturedConfig must stay unset, so
      // a subsequent forRequest() call still throws instead of silently
      // reconfiguring every request with a config core already rejected.
      return executeCommand("configure", options).then((result) => {
        capturedConfig = options;
        // core's config validation applies this same default, but only to
        // its own internal copy — this instance's token accessor is built
        // from the raw options, so an omitted imsHost would otherwise
        // become the literal string "undefined" in the token URL.
        const edgeCredentials = /** @type {any} */ (options).edgeCredentials;
        sharedGetImsAccessToken = createGetImsAccessToken({
          edgeCredentials: {
            ...edgeCredentials,
            imsHost: edgeCredentials.imsHost || DEFAULT_IMS_HOST,
          },
        });
        return result;
      });
    },
    forRequest,
  };
};

export default createNodeAlloy;
