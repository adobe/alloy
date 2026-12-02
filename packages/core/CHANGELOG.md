# @adobe/alloy-core

## 1.5.0-beta.2

### Patch Changes

- [#1650](https://github.com/adobe/alloy/pull/1650) [`c28fa49`](https://github.com/adobe/alloy/commit/c28fa4975db6454df11e44e3e7b6dae1e3500fb9) Thanks [@carterworks](https://github.com/carterworks)! - Eliminate the legacy `__VERSION__` build-time placeholder across all packages and emit static version modules into published `dist/` output. `@adobe/alloy-core`, `@adobe/alloy`, `@adobe/alloy-node`, and the Tags extension always report real semver versions, and downstream bundlers such as Rollup no longer require `@rollup/plugin-json` to consume `@adobe/alloy` or `@adobe/alloy-core`.

## 1.5.0-beta.1

### Minor Changes

- [#1607](https://github.com/adobe/alloy/pull/1607) [`7162959`](https://github.com/adobe/alloy/commit/7162959cc6d7d1e7451729581f2dd924e497018b) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Added a `serverSideTimestamp` option to the `context` configuration. It is off by default. When you add it to `context`, Web SDK leaves `xdm.timestamp` out of the events it sends to Edge Network, and Edge Network stamps each event with its own time. Use it when your visitors' device clocks are unreliable. This applies to `sendEvent`, link clicks, personalization notifications, media session starts, advertising conversions, and push notification tracking. Media events sent after the session starts keep the device time, because the media endpoint requires it. A timestamp you set yourself, in the XDM you pass or in `onBeforeEventSend`, is still sent as is.

### Patch Changes

- [#1607](https://github.com/adobe/alloy/pull/1607) [`7162959`](https://github.com/adobe/alloy/commit/7162959cc6d7d1e7451729581f2dd924e497018b) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Fixed `sendConversationEvent` replacing XDM fields you pass, such as `timestamp`, with the values Web SDK collects automatically. As with `sendEvent`, the XDM you pass now takes precedence.

## 1.4.2-beta.0

### Patch Changes

- [#1624](https://github.com/adobe/alloy/pull/1624) [`669af1b`](https://github.com/adobe/alloy/commit/669af1b988e34899d75d271271e3d273b0c651a1) Thanks [@dompuiu](https://github.com/dompuiu)! - `@adobe/alloy` is now written in TypeScript. Runtime behavior is unchanged. Packaging changes:
  - The `.`, `./baseCode.js`, `./standalone.js` and `./serviceWorker.js` entries now resolve to compiled JavaScript in `dist/` instead of the raw `src/` files. The package still ships `src/`, so custom builds keep working.
  - Type declarations moved from `dist/types/browser/src/...` to sit next to the compiled files in `dist/` (for example `dist/index.d.ts`). Imports through the package entries pick them up automatically. Code that referenced the old `dist/types/...` paths directly must switch to the package entries.

## 1.4.1

### Patch Changes

- [#1629](https://github.com/adobe/alloy/pull/1629) [`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1) Thanks [@carterworks](https://github.com/carterworks)! - Use the platform-provided SDK version consistently in XDM implementation details, library info, rules, and media metadata. This fixes npm installations reporting the literal `__VERSION__` placeholder without changing package entry points.

  Platform services expose the optional version as `libraryVersion`. Library info continues to accept the legacy `libraryVersionOverride` field for compatibility with existing Node SDK releases.

## 1.4.1-beta.0

### Patch Changes

- [#1629](https://github.com/adobe/alloy/pull/1629) [`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1) Thanks [@carterworks](https://github.com/carterworks)! - Use the platform-provided SDK version consistently in XDM implementation details, library info, rules, and media metadata. This fixes npm installations reporting the literal `__VERSION__` placeholder without changing package entry points.

  Platform services expose the optional version as `libraryVersion`. Library info continues to accept the legacy `libraryVersionOverride` field for compatibility with existing Node SDK releases.

## 1.4.0

### Minor Changes

- [#1612](https://github.com/adobe/alloy/pull/1612) [`d3c9bc0`](https://github.com/adobe/alloy/commit/d3c9bc096b9b4fc9090b98efe34288b517f46957) Thanks [@dompuiu](https://github.com/dompuiu)! - `@adobe/alloy-core` is now written in TypeScript and ships typed declarations for its public entry, services, core contracts and built-in components. Runtime behavior is unchanged: the browser bundles are byte-identical. A few public types are stricter, so TypeScript consumers may need small changes:
  - `createCustomInstance` now accepts only component creators (`ComponentCreator[]`) for `components`, and its options are typed (`CreateCustomInstanceOptions`, `CreateInstanceOptions`). The instance still returns `Promise<any>`, and its type is exported as `AlloyInstance`.
  - `Response.getPayloadsByType` is generic (`getPayloadsByType<T>(type)`), so custom `Response` implementations must match the new signature.
  - `Component` and `ComponentCreator` are generic, so a custom component can type the tools, command options and lifecycle payloads it receives.

### Patch Changes

- [#1610](https://github.com/adobe/alloy/pull/1610) [`6002ced`](https://github.com/adobe/alloy/commit/6002ced1f334c3c120548d8ae45f4f2e92fb1971) Thanks [@dompuiu](https://github.com/dompuiu)! - Rulesets are now evaluated against outgoing events that do not request personalization, such as content card display, interact and dismiss notifications, and event history operations from matching rules are recorded. For example, Adobe Journey Optimizer's "disqualify on dismiss" rule now records the dismissal, so a dismissed content card stays hidden without calling `evaluateRulesets` manually.

- [#1620](https://github.com/adobe/alloy/pull/1620) [`4015990`](https://github.com/adobe/alloy/commit/401599025180f5a4e1aa5dade59b9be11517042b) Thanks [@carterworks](https://github.com/carterworks)! - Fix validation client IDs being created and persisted without an active Assurance validation session (PDCL-17400).

- [#1623](https://github.com/adobe/alloy/pull/1623) [`d4a93ca`](https://github.com/adobe/alloy/commit/d4a93ca4e62e10329520c6bfbf57a41d89b726f0) Thanks [@carterworks](https://github.com/carterworks)! - Fixed monitoring hooks not firing for monitors registered after instance creation, including the Web SDK Tags extension's "Monitoring hook triggered" events.

## 1.4.0-beta.3

### Patch Changes

- [#1623](https://github.com/adobe/alloy/pull/1623) [`d4a93ca`](https://github.com/adobe/alloy/commit/d4a93ca4e62e10329520c6bfbf57a41d89b726f0) Thanks [@carterworks](https://github.com/carterworks)! - Fixed monitoring hooks not firing for monitors registered after instance creation, including the Web SDK Tags extension's "Monitoring hook triggered" events.

## 1.4.0-beta.2

### Patch Changes

- [#1620](https://github.com/adobe/alloy/pull/1620) [`4015990`](https://github.com/adobe/alloy/commit/401599025180f5a4e1aa5dade59b9be11517042b) Thanks [@carterworks](https://github.com/carterworks)! - Fix validation client IDs being created and persisted without an active Assurance validation session (PDCL-17400).

## 1.4.0-beta.1

### Minor Changes

- [#1612](https://github.com/adobe/alloy/pull/1612) [`d3c9bc0`](https://github.com/adobe/alloy/commit/d3c9bc096b9b4fc9090b98efe34288b517f46957) Thanks [@dompuiu](https://github.com/dompuiu)! - `@adobe/alloy-core` is now written in TypeScript and ships typed declarations for its public entry, services, core contracts and built-in components. Runtime behavior is unchanged: the browser bundles are byte-identical. A few public types are stricter, so TypeScript consumers may need small changes:
  - `createCustomInstance` now accepts only component creators (`ComponentCreator[]`) for `components`, and its options are typed (`CreateCustomInstanceOptions`, `CreateInstanceOptions`). The instance still returns `Promise<any>`, and its type is exported as `AlloyInstance`.
  - `Response.getPayloadsByType` is generic (`getPayloadsByType<T>(type)`), so custom `Response` implementations must match the new signature.
  - `Component` and `ComponentCreator` are generic, so a custom component can type the tools, command options and lifecycle payloads it receives.

## 1.3.2-beta.0

### Patch Changes

- [#1610](https://github.com/adobe/alloy/pull/1610) [`6002ced`](https://github.com/adobe/alloy/commit/6002ced1f334c3c120548d8ae45f4f2e92fb1971) Thanks [@dompuiu](https://github.com/dompuiu)! - Rulesets are now evaluated against outgoing events that do not request personalization, such as content card display, interact and dismiss notifications, and event history operations from matching rules are recorded. For example, Adobe Journey Optimizer's "disqualify on dismiss" rule now records the dismissal, so a dismissed content card stays hidden without calling `evaluateRulesets` manually.

## 1.3.1

### Patch Changes

- [#1602](https://github.com/adobe/alloy/pull/1602) [`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Requests sent with `sendBeacon` (for example, `sendEvent` with `documentUnloading: true`) no longer log "Received response with status code 204". The browser gives no response for `sendBeacon` requests, so the debug log now says the request was sent using `sendBeacon`, that no response is available, and that browser developer tools may show it as canceled if the page navigates away.

- [#1597](https://github.com/adobe/alloy/pull/1597) [`81f5979`](https://github.com/adobe/alloy/commit/81f5979294ae1ab572150fc1d0c969b9644f69e0) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Fixed event history operations from Adobe Journey Optimizer dropping the `iam.action` field. Inserted events now include the action, so they are recorded in the same event history entry as the matching Web SDK interaction (for example, an in-app message `clicked` interaction) and can be counted by historical rule conditions that filter on an action.

- [#1601](https://github.com/adobe/alloy/pull/1601) [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Events sent with `documentUnloading: true` that still go to the `interact` endpoint with `fetch` (for example, before an identity has been established) now use `keepalive`, so the browser finishes the request even if the page navigates away. If the browser refuses the `keepalive` request because the page's in-flight `keepalive` data would exceed 64 KiB, the request is retried as a regular `fetch`.

## 1.3.1-beta.1

### Patch Changes

- [#1597](https://github.com/adobe/alloy/pull/1597) [`81f5979`](https://github.com/adobe/alloy/commit/81f5979294ae1ab572150fc1d0c969b9644f69e0) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Fixed event history operations from Adobe Journey Optimizer dropping the `iam.action` field. Inserted events now include the action, so they are recorded in the same event history entry as the matching Web SDK interaction (for example, an in-app message `clicked` interaction) and can be counted by historical rule conditions that filter on an action.

## 1.3.1-beta.0

### Patch Changes

- [#1602](https://github.com/adobe/alloy/pull/1602) [`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Requests sent with `sendBeacon` (for example, `sendEvent` with `documentUnloading: true`) no longer log "Received response with status code 204". The browser gives no response for `sendBeacon` requests, so the debug log now says the request was sent using `sendBeacon`, that no response is available, and that browser developer tools may show it as canceled if the page navigates away.

- [#1601](https://github.com/adobe/alloy/pull/1601) [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Events sent with `documentUnloading: true` that still go to the `interact` endpoint with `fetch` (for example, before an identity has been established) now use `keepalive`, so the browser finishes the request even if the page navigates away. If the browser refuses the `keepalive` request because the page's in-flight `keepalive` data would exceed 64 KiB, the request is retried as a regular `fetch`.

## 1.3.0

### Minor Changes

- [#1596](https://github.com/adobe/alloy/pull/1596) [`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d) Thanks [@kaiyuan-developer](https://github.com/kaiyuan-developer)! - Added an optional `surfaces` option to the Brand Concierge `sendConversationEvent` command. The provided surfaces are sent with the conversation request, followed by the page surface.

- [#1571](https://github.com/adobe/alloy/pull/1571) [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fixed `getLibraryInfo()` returning the literal, unreplaced `"__VERSION__"` build placeholder in Node (it now reports `@adobe/alloy-node`'s own version, the same way `implementationDetails.version` already did).

  Added `edgeCredentials` (OAuth Server-to-Server) to `configure()`. When present, `sendEvent()` authenticates against the Edge Network Server API (v2) instead of the standard unauthenticated endpoint — verified against a real credentialed project. `setConsent`/`getIdentity` continue to use the standard v1 endpoint regardless, since the Server API has no v2 equivalent for those actions. An authenticated `sendEvent()` requires an explicit primary identity in the event (`xdm.identityMap`), since there's no browser cookie for Edge Network to resolve identity from server-to-server.

  In `@adobe/alloy-node`, `edgeCredentials` is **required**, not optional — Node runs in a trusted, client-controlled environment, so `configure()` rejects if it's missing rather than falling back to the unauthenticated v1 endpoint. (It remains optional, and generally inadvisable, in the browser bundle, where shipping a client secret defeats the point of it being a secret.)

  `@adobe/alloy-node`'s `configure()` also now rejects `defaultConsent: "pending"`. Node has no equivalent of a browser page's lifetime to hold a pending consent decision across separate HTTP requests — a pending `sendEvent()`/`getIdentity()` on one `forRequest()` call could only ever be released by a `setConsent()` on that exact same call, never by a later request for the same visitor, which was a footgun rather than a usable feature. Use `"in"` or `"out"`, and gate calling `sendEvent()`/`setConsent()` on your own persisted consent decision instead.

### Patch Changes

- [#1571](https://github.com/adobe/alloy/pull/1571) [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fixed `edgeCredentials.clientSecret` being exposed in plaintext — via `getLibraryInfo()`'s result, the browser/Node console when `debugEnabled`/`setDebug` is on, and any registered `monitors` (e.g. `onInstanceConfigured`, `onBeforeCommand`). `clientSecret` is now replaced with `"[REDACTED]"` wherever a config/options object carrying `edgeCredentials` is logged, notified to a monitor, or returned from `getLibraryInfo()` — a real risk for customer implementations that naively log or inspect that data. Only `edgeCredentials.clientSecret` itself is touched; everything else, including functions like `onBeforeEventSend`, is left as the exact same reference.

## 1.3.0-beta.1

### Minor Changes

- [#1596](https://github.com/adobe/alloy/pull/1596) [`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d) Thanks [@kaiyuan-developer](https://github.com/kaiyuan-developer)! - Added an optional `surfaces` option to the Brand Concierge `sendConversationEvent` command. The provided surfaces are sent with the conversation request, followed by the page surface.

## 1.3.0-beta.0

### Minor Changes

- [#1571](https://github.com/adobe/alloy/pull/1571) [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fixed `getLibraryInfo()` returning the literal, unreplaced `"__VERSION__"` build placeholder in Node (it now reports `@adobe/alloy-node`'s own version, the same way `implementationDetails.version` already did).

  Added `edgeCredentials` (OAuth Server-to-Server) to `configure()`. When present, `sendEvent()` authenticates against the Edge Network Server API (v2) instead of the standard unauthenticated endpoint — verified against a real credentialed project. `setConsent`/`getIdentity` continue to use the standard v1 endpoint regardless, since the Server API has no v2 equivalent for those actions. An authenticated `sendEvent()` requires an explicit primary identity in the event (`xdm.identityMap`), since there's no browser cookie for Edge Network to resolve identity from server-to-server.

  In `@adobe/alloy-node`, `edgeCredentials` is **required**, not optional — Node runs in a trusted, client-controlled environment, so `configure()` rejects if it's missing rather than falling back to the unauthenticated v1 endpoint. (It remains optional, and generally inadvisable, in the browser bundle, where shipping a client secret defeats the point of it being a secret.)

  `@adobe/alloy-node`'s `configure()` also now rejects `defaultConsent: "pending"`. Node has no equivalent of a browser page's lifetime to hold a pending consent decision across separate HTTP requests — a pending `sendEvent()`/`getIdentity()` on one `forRequest()` call could only ever be released by a `setConsent()` on that exact same call, never by a later request for the same visitor, which was a footgun rather than a usable feature. Use `"in"` or `"out"`, and gate calling `sendEvent()`/`setConsent()` on your own persisted consent decision instead.

### Patch Changes

- [#1571](https://github.com/adobe/alloy/pull/1571) [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fixed `edgeCredentials.clientSecret` being exposed in plaintext — via `getLibraryInfo()`'s result, the browser/Node console when `debugEnabled`/`setDebug` is on, and any registered `monitors` (e.g. `onInstanceConfigured`, `onBeforeCommand`). `clientSecret` is now replaced with `"[REDACTED]"` wherever a config/options object carrying `edgeCredentials` is logged, notified to a monitor, or returned from `getLibraryInfo()` — a real risk for customer implementations that naively log or inspect that data. Only `edgeCredentials.clientSecret` itself is touched; everything else, including functions like `onBeforeEventSend`, is left as the exact same reference.

## 1.2.3

### Patch Changes

- [#1561](https://github.com/adobe/alloy/pull/1561) [`7ac18dc`](https://github.com/adobe/alloy/commit/7ac18dc37a1d42b88a7521bc0fa6c88ea0bfb82c) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Created MVP for node package

- [#1522](https://github.com/adobe/alloy/pull/1522) [`80257dc`](https://github.com/adobe/alloy/commit/80257dcb4f313cd602126371e448d1648507805a) Thanks [@ninaceban](https://github.com/ninaceban)! - Always forward the Marketo Munchkin cookie (`_mkto_trk`) to the Edge Network by adding it to the cookie-transfer allowlist, so the server can resolve the visitor's Marketo identity. Additionally, Brand Concierge gains a `conversation.transferCookies` configuration option for forwarding extra first-party cookies into the conversation request `meta.state`.

- [#1564](https://github.com/adobe/alloy/pull/1564) [`34fab83`](https://github.com/adobe/alloy/commit/34fab83b4aa76fc7c1c023c47a1bd5a7f968082d) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added Consent and a minimal Context component to the Node SDK. `setConsent` is now available (scoped per-visitor), and every event now carries `implementationDetails`. `forRequest({ request })` accepts the real incoming HTTP request to forward the visitor's `User-Agent`/`Accept-Language` headers to Edge Network and derive `web.webPageDetails.URL` from the `Referer` header.

## 1.2.3-beta.2

### Patch Changes

- [#1564](https://github.com/adobe/alloy/pull/1564) [`34fab83`](https://github.com/adobe/alloy/commit/34fab83b4aa76fc7c1c023c47a1bd5a7f968082d) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added Consent and a minimal Context component to the Node SDK. `setConsent` is now available (scoped per-visitor), and every event now carries `implementationDetails`. `forRequest({ request })` accepts the real incoming HTTP request to forward the visitor's `User-Agent`/`Accept-Language` headers to Edge Network and derive `web.webPageDetails.URL` from the `Referer` header.

## 1.2.3-beta.1

### Patch Changes

- [#1522](https://github.com/adobe/alloy/pull/1522) [`80257dc`](https://github.com/adobe/alloy/commit/80257dcb4f313cd602126371e448d1648507805a) Thanks [@ninaceban](https://github.com/ninaceban)! - Always forward the Marketo Munchkin cookie (`_mkto_trk`) to the Edge Network by adding it to the cookie-transfer allowlist, so the server can resolve the visitor's Marketo identity. Additionally, Brand Concierge gains a `conversation.transferCookies` configuration option for forwarding extra first-party cookies into the conversation request `meta.state`.

## 1.2.3-beta.0

### Patch Changes

- [#1561](https://github.com/adobe/alloy/pull/1561) [`7ac18dc`](https://github.com/adobe/alloy/commit/7ac18dc37a1d42b88a7521bc0fa6c88ea0bfb82c) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Created MVP for node package

## 1.2.2

### Patch Changes

- [#1558](https://github.com/adobe/alloy/pull/1558) [`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80) Thanks [@dompuiu](https://github.com/dompuiu)! - Check if ECID from push notification payload matches the ECID from the browser before showing the notification.
  Fix type errors in the push notification component.

- [#1524](https://github.com/adobe/alloy/pull/1524) [`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Refactor: browser-specific resources no longer referenced in core

## 1.2.2-beta.1

### Patch Changes

- [#1558](https://github.com/adobe/alloy/pull/1558) [`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80) Thanks [@dompuiu](https://github.com/dompuiu)! - Check if ECID from push notification payload matches the ECID from the browser before showing the notification.
  Fix type errors in the push notification component.

## 1.2.2-beta.0

### Patch Changes

- [#1524](https://github.com/adobe/alloy/pull/1524) [`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Refactor: browser-specific resources no longer referenced in core

## 1.2.1

### Patch Changes

- [#1519](https://github.com/adobe/alloy/pull/1519) [`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6) Thanks [@carterworks](https://github.com/carterworks)! - Fixed an issue where event.destinations were missing for customers using commerce personalization without Adobe Journey Optimizer.

- [#1531](https://github.com/adobe/alloy/pull/1531) [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d) Thanks [@carterworks](https://github.com/carterworks)! - manual bump of version number to trigger package release process

## 1.2.1-beta.1

### Patch Changes

- [#1531](https://github.com/adobe/alloy/pull/1531) [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d) Thanks [@carterworks](https://github.com/carterworks)! - manual bump of version number to trigger package release process

## 1.2.1-beta.0

### Patch Changes

- [#1519](https://github.com/adobe/alloy/pull/1519) [`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6) Thanks [@carterworks](https://github.com/carterworks)! - Fixed an issue where event.destinations were missing for customers using commerce personalization without Adobe Journey Optimizer.

## 1.2.0

### Minor Changes

- [#1504](https://github.com/adobe/alloy/pull/1504) [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7) Thanks [@ninaceban](https://github.com/ninaceban)! - Added `region` configuration option to the Brand Concierge component. When set, the region is used to route conversation requests to a specific Adobe edge node (e.g. `va7`, `or2`, `irl1`). The Tags extension UI now includes a Region field in the Brand Concierge configuration section.

### Patch Changes

- [#1511](https://github.com/adobe/alloy/pull/1511) [`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Introduced platform services; moved browser-specific logic to browser's platform services

- [#1517](https://github.com/adobe/alloy/pull/1517) [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number, again, to trigger release

- [#1512](https://github.com/adobe/alloy/pull/1512) [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number

## 1.2.0-beta.2

### Patch Changes

- [#1511](https://github.com/adobe/alloy/pull/1511) [`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Introduced platform services; moved browser-specific logic to browser's platform services

## 1.2.0-beta.1

### Patch Changes

- [#1517](https://github.com/adobe/alloy/pull/1517) [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number, again, to trigger release

- [#1512](https://github.com/adobe/alloy/pull/1512) [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number

## 1.2.0-beta.0

### Minor Changes

- [#1504](https://github.com/adobe/alloy/pull/1504) [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7) Thanks [@ninaceban](https://github.com/ninaceban)! - Added `region` configuration option to the Brand Concierge component. When set, the region is used to route conversation requests to a specific Adobe edge node (e.g. `va7`, `or2`, `irl1`). The Tags extension UI now includes a Region field in the Brand Concierge configuration section.

## 1.1.2

### Patch Changes

- [#1487](https://github.com/adobe/alloy/pull/1487) [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063) Thanks [@ksakhare2021](https://github.com/ksakhare2021)! - Advertising: emit `_experience.adcloud.stitchId` on outgoing Experience Events containing SurferID and hashed client IP address

- [#1486](https://github.com/adobe/alloy/pull/1486) [`e120399`](https://github.com/adobe/alloy/commit/e12039919c68cd8479e7901e06896272e1f41cc4) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Move browser-specific components (Personalization, Context, Advertising, PushNotifications) from core package to browser package

- [#1489](https://github.com/adobe/alloy/pull/1489) [`259138e`](https://github.com/adobe/alloy/commit/259138eb8743c8a22b60722ceafee7d1aabdb6d5) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added enhancements for detecting and decoding adobe_mc in the URI

- [#1480](https://github.com/adobe/alloy/pull/1480) [`2760287`](https://github.com/adobe/alloy/commit/2760287005308260fe3b5da83a6ce4f8ef6d6635) Thanks [@ninaceban](https://github.com/ninaceban)! - Include XDM in all Brand Concierge events

- [#1491](https://github.com/adobe/alloy/pull/1491) [`f2a616c`](https://github.com/adobe/alloy/commit/f2a616cfcaaf44020cba6ecb6b623d66ef305017) Thanks [@adhir111](https://github.com/adhir111)! - Skip advertising identity resolution (Surfer ID, ID5, RampID) on `sendEvent` when no enabled `advertiserSettings` are configured. Previously, every event would load third-party scripts and inject iframes even when there was no advertiser to stitch identities to.

- [#1475](https://github.com/adobe/alloy/pull/1475) [`50307a9`](https://github.com/adobe/alloy/commit/50307a9e41ff0173a08b1d52e5ad8fea2f53454d) Thanks [@carterworks](https://github.com/carterworks)! - Improve send event performance by removing identity destination completion hold

## 1.1.2-beta.3

### Patch Changes

- [#1487](https://github.com/adobe/alloy/pull/1487) [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063) Thanks [@ksakhare2021](https://github.com/ksakhare2021)! - Advertising: emit `_experience.adcloud.stitchId` on outgoing Experience Events containing SurferID and hashed client IP address

## 1.1.2-beta.2

### Patch Changes

- [#1486](https://github.com/adobe/alloy/pull/1486) [`e120399`](https://github.com/adobe/alloy/commit/e12039919c68cd8479e7901e06896272e1f41cc4) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Move browser-specific components (Personalization, Context, Advertising, PushNotifications) from core package to browser package

- [#1489](https://github.com/adobe/alloy/pull/1489) [`259138e`](https://github.com/adobe/alloy/commit/259138eb8743c8a22b60722ceafee7d1aabdb6d5) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added enhancements for detecting and decoding adobe_mc in the URI

- [#1491](https://github.com/adobe/alloy/pull/1491) [`f2a616c`](https://github.com/adobe/alloy/commit/f2a616cfcaaf44020cba6ecb6b623d66ef305017) Thanks [@adhir111](https://github.com/adhir111)! - Skip advertising identity resolution (Surfer ID, ID5, RampID) on `sendEvent` when no enabled `advertiserSettings` are configured. Previously, every event would load third-party scripts and inject iframes even when there was no advertiser to stitch identities to.

## 1.1.2-beta.1

### Patch Changes

- 2760287: Include XDM in all Brand Concierge events

## 1.1.2-beta.0

### Patch Changes

- 50307a9: Improve send event performance by removing identity destination completion hold

## 1.1.1

### Patch Changes

- f225f28: Create `@adobe/alloy-core` npm package

## 1.1.1-beta.0

### Patch Changes

- f225f28: Create `@adobe/alloy-core` npm package

## 1.1.0
