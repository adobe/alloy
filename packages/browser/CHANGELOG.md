# @adobe/alloy

## 2.38.0-beta.2

### Patch Changes

- [#1650](https://github.com/adobe/alloy/pull/1650) [`c28fa49`](https://github.com/adobe/alloy/commit/c28fa4975db6454df11e44e3e7b6dae1e3500fb9) Thanks [@carterworks](https://github.com/carterworks)! - Eliminate the legacy `__VERSION__` build-time placeholder across all packages and emit static version modules into published `dist/` output. `@adobe/alloy-core`, `@adobe/alloy`, `@adobe/alloy-node`, and the Tags extension always report real semver versions, and downstream bundlers such as Rollup no longer require `@rollup/plugin-json` to consume `@adobe/alloy` or `@adobe/alloy-core`.
- Updated dependencies [[`c28fa49`](https://github.com/adobe/alloy/commit/c28fa4975db6454df11e44e3e7b6dae1e3500fb9)]:
  - @adobe/alloy-core@1.5.0-beta.2

## 2.38.0-beta.1

### Minor Changes

- [#1607](https://github.com/adobe/alloy/pull/1607) [`7162959`](https://github.com/adobe/alloy/commit/7162959cc6d7d1e7451729581f2dd924e497018b) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Added a `serverSideTimestamp` option to the `context` configuration. It is off by default. When you add it to `context`, Web SDK leaves `xdm.timestamp` out of the events it sends to Edge Network, and Edge Network stamps each event with its own time. Use it when your visitors' device clocks are unreliable. This applies to `sendEvent`, link clicks, personalization notifications, media session starts, advertising conversions, and push notification tracking. Media events sent after the session starts keep the device time, because the media endpoint requires it. A timestamp you set yourself, in the XDM you pass or in `onBeforeEventSend`, is still sent as is.

### Patch Changes

- Updated dependencies [[`7162959`](https://github.com/adobe/alloy/commit/7162959cc6d7d1e7451729581f2dd924e497018b), [`7162959`](https://github.com/adobe/alloy/commit/7162959cc6d7d1e7451729581f2dd924e497018b)]:
  - @adobe/alloy-core@1.5.0-beta.1

## 2.38.0-beta.0

### Minor Changes

- [#1624](https://github.com/adobe/alloy/pull/1624) [`669af1b`](https://github.com/adobe/alloy/commit/669af1b988e34899d75d271271e3d273b0c651a1) Thanks [@dompuiu](https://github.com/dompuiu)! - `@adobe/alloy` is now written in TypeScript. Runtime behavior is unchanged. Packaging changes:
  - The `.`, `./baseCode.js`, `./standalone.js` and `./serviceWorker.js` entries now resolve to compiled JavaScript in `dist/` instead of the raw `src/` files. The package still ships `src/`, so custom builds keep working.
  - Type declarations moved from `dist/types/browser/src/...` to sit next to the compiled files in `dist/` (for example `dist/index.d.ts`). Imports through the package entries pick them up automatically. Code that referenced the old `dist/types/...` paths directly must switch to the package entries.

### Patch Changes

- Updated dependencies [[`669af1b`](https://github.com/adobe/alloy/commit/669af1b988e34899d75d271271e3d273b0c651a1)]:
  - @adobe/alloy-core@1.4.2-beta.0

## 2.37.1

### Patch Changes

- [#1629](https://github.com/adobe/alloy/pull/1629) [`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1) Thanks [@carterworks](https://github.com/carterworks)! - Use the platform-provided SDK version consistently in XDM implementation details, library info, rules, and media metadata. This fixes npm installations reporting the literal `__VERSION__` placeholder without changing package entry points.

  Platform services expose the optional version as `libraryVersion`. Library info continues to accept the legacy `libraryVersionOverride` field for compatibility with existing Node SDK releases.

- Updated dependencies [[`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1)]:
  - @adobe/alloy-core@1.4.1

## 2.37.1-beta.0

### Patch Changes

- [#1629](https://github.com/adobe/alloy/pull/1629) [`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1) Thanks [@carterworks](https://github.com/carterworks)! - Use the platform-provided SDK version consistently in XDM implementation details, library info, rules, and media metadata. This fixes npm installations reporting the literal `__VERSION__` placeholder without changing package entry points.

  Platform services expose the optional version as `libraryVersion`. Library info continues to accept the legacy `libraryVersionOverride` field for compatibility with existing Node SDK releases.

- Updated dependencies [[`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1)]:
  - @adobe/alloy-core@1.4.1-beta.0

## 2.37.0

### Minor Changes

- [#1615](https://github.com/adobe/alloy/pull/1615) [`fb2d750`](https://github.com/adobe/alloy/commit/fb2d7501268b8b9692a4eda70533da7fdeb181bb) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Added an `advertising.enabled` configuration option. It is `true` by default. Set it to `false` to turn off the Advertising component at runtime without removing it from your build: Web SDK then sends no click-through or view-through conversions, adds no advertising IDs to events (even when `handleAdvertisingData` is `"auto"` or `"wait"`), loads no advertising scripts or iframes, and leaves advertising cookies alone. The value must be a boolean.

### Patch Changes

- Updated dependencies [[`d3c9bc0`](https://github.com/adobe/alloy/commit/d3c9bc096b9b4fc9090b98efe34288b517f46957), [`6002ced`](https://github.com/adobe/alloy/commit/6002ced1f334c3c120548d8ae45f4f2e92fb1971), [`4015990`](https://github.com/adobe/alloy/commit/401599025180f5a4e1aa5dade59b9be11517042b), [`d4a93ca`](https://github.com/adobe/alloy/commit/d4a93ca4e62e10329520c6bfbf57a41d89b726f0)]:
  - @adobe/alloy-core@1.4.0

## 2.37.0-beta.2

### Minor Changes

- [#1615](https://github.com/adobe/alloy/pull/1615) [`fb2d750`](https://github.com/adobe/alloy/commit/fb2d7501268b8b9692a4eda70533da7fdeb181bb) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Added an `advertising.enabled` configuration option. It is `true` by default. Set it to `false` to turn off the Advertising component at runtime without removing it from your build: Web SDK then sends no click-through or view-through conversions, adds no advertising IDs to events (even when `handleAdvertisingData` is `"auto"` or `"wait"`), loads no advertising scripts or iframes, and leaves advertising cookies alone. The value must be a boolean.

## 2.36.2-beta.1

### Patch Changes

- Updated dependencies [[`d3c9bc0`](https://github.com/adobe/alloy/commit/d3c9bc096b9b4fc9090b98efe34288b517f46957)]:
  - @adobe/alloy-core@1.4.0-beta.1

## 2.36.2-beta.0

### Patch Changes

- Updated dependencies [[`6002ced`](https://github.com/adobe/alloy/commit/6002ced1f334c3c120548d8ae45f4f2e92fb1971)]:
  - @adobe/alloy-core@1.3.2-beta.0

## 2.36.1

### Patch Changes

- [#1602](https://github.com/adobe/alloy/pull/1602) [`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Requests sent with `sendBeacon` (for example, `sendEvent` with `documentUnloading: true`) no longer log "Received response with status code 204". The browser gives no response for `sendBeacon` requests, so the debug log now says the request was sent using `sendBeacon`, that no response is available, and that browser developer tools may show it as canceled if the page navigates away.

- [#1601](https://github.com/adobe/alloy/pull/1601) [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Events sent with `documentUnloading: true` that still go to the `interact` endpoint with `fetch` (for example, before an identity has been established) now use `keepalive`, so the browser finishes the request even if the page navigates away. If the browser refuses the `keepalive` request because the page's in-flight `keepalive` data would exceed 64 KiB, the request is retried as a regular `fetch`.

- Updated dependencies [[`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613), [`81f5979`](https://github.com/adobe/alloy/commit/81f5979294ae1ab572150fc1d0c969b9644f69e0), [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0)]:
  - @adobe/alloy-core@1.3.1

## 2.36.1-beta.0

### Patch Changes

- [#1602](https://github.com/adobe/alloy/pull/1602) [`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Requests sent with `sendBeacon` (for example, `sendEvent` with `documentUnloading: true`) no longer log "Received response with status code 204". The browser gives no response for `sendBeacon` requests, so the debug log now says the request was sent using `sendBeacon`, that no response is available, and that browser developer tools may show it as canceled if the page navigates away.

- [#1601](https://github.com/adobe/alloy/pull/1601) [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Events sent with `documentUnloading: true` that still go to the `interact` endpoint with `fetch` (for example, before an identity has been established) now use `keepalive`, so the browser finishes the request even if the page navigates away. If the browser refuses the `keepalive` request because the page's in-flight `keepalive` data would exceed 64 KiB, the request is retried as a regular `fetch`.

- Updated dependencies [[`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613), [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0)]:
  - @adobe/alloy-core@1.3.1-beta.0

## 2.36.0

### Minor Changes

- [#1596](https://github.com/adobe/alloy/pull/1596) [`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d) Thanks [@kaiyuan-developer](https://github.com/kaiyuan-developer)! - Added an optional `surfaces` option to the Brand Concierge `sendConversationEvent` command. The provided surfaces are sent with the conversation request, followed by the page surface.

### Patch Changes

- Updated dependencies [[`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d), [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24), [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24)]:
  - @adobe/alloy-core@1.3.0

## 2.36.0-beta.1

### Minor Changes

- [#1596](https://github.com/adobe/alloy/pull/1596) [`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d) Thanks [@kaiyuan-developer](https://github.com/kaiyuan-developer)! - Added an optional `surfaces` option to the Brand Concierge `sendConversationEvent` command. The provided surfaces are sent with the conversation request, followed by the page surface.

### Patch Changes

- Updated dependencies [[`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d)]:
  - @adobe/alloy-core@1.3.0-beta.1

## 2.35.2-beta.0

### Patch Changes

- Updated dependencies [[`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24), [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24)]:
  - @adobe/alloy-core@1.3.0-beta.0

## 2.35.1

### Patch Changes

- [#1562](https://github.com/adobe/alloy/pull/1562) [`dde0fe1`](https://github.com/adobe/alloy/commit/dde0fe189dc15b58dca21459af7b7c747fc5acb9) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Execute inline ES module scripts (`<script type="module">`) found in Personalization offers as modules. Inline modules are now re-created in the document head (like remote scripts) so the browser runs them with module semantics, instead of being executed as classic scripts — which broke module-only syntax such as `import`/`export`.

  When re-creating a script in the document head to force execution, the Web SDK now copies only the attributes needed to execute it correctly — `type`, `src`, `nonce`, `crossorigin`, `integrity`, `referrerpolicy`, `fetchpriority`, and `nomodule` — rather than all author attributes. This prevents the re-created script from creating duplicate `id`/`class` matches (for `document.getElementById`/`querySelector`) with the original, inert offer script element, while still executing with the same fetch/CORS/SRI semantics as the original. The page's current CSP nonce, when found, takes priority over any nonce written into the source markup. Re-created classic inline scripts now also preserve `nomodule`, so an author's module-browser fallback script is still skipped as intended.

  Scripts whose `type` isn't recognized as executable (absent/empty, a JavaScript MIME type, or `"module"`) — e.g. `importmap`, `application/json`, or a templating library's custom type — are no longer extracted or re-created at all. These were never executed by the browser regardless of insertion method, so they're left untouched in place instead of being forced through the inline/remote script pipeline.

- Updated dependencies [[`7ac18dc`](https://github.com/adobe/alloy/commit/7ac18dc37a1d42b88a7521bc0fa6c88ea0bfb82c), [`80257dc`](https://github.com/adobe/alloy/commit/80257dcb4f313cd602126371e448d1648507805a), [`34fab83`](https://github.com/adobe/alloy/commit/34fab83b4aa76fc7c1c023c47a1bd5a7f968082d)]:
  - @adobe/alloy-core@1.2.3

## 2.35.1-beta.1

### Patch Changes

- [#1562](https://github.com/adobe/alloy/pull/1562) [`dde0fe1`](https://github.com/adobe/alloy/commit/dde0fe189dc15b58dca21459af7b7c747fc5acb9) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Execute inline ES module scripts (`<script type="module">`) found in Personalization offers as modules. Inline modules are now re-created in the document head (like remote scripts) so the browser runs them with module semantics, instead of being executed as classic scripts — which broke module-only syntax such as `import`/`export`.

  When re-creating a script in the document head to force execution, the Web SDK now copies only the attributes needed to execute it correctly — `type`, `src`, `nonce`, `crossorigin`, `integrity`, `referrerpolicy`, `fetchpriority`, and `nomodule` — rather than all author attributes. This prevents the re-created script from creating duplicate `id`/`class` matches (for `document.getElementById`/`querySelector`) with the original, inert offer script element, while still executing with the same fetch/CORS/SRI semantics as the original. The page's current CSP nonce, when found, takes priority over any nonce written into the source markup. Re-created classic inline scripts now also preserve `nomodule`, so an author's module-browser fallback script is still skipped as intended.

  Scripts whose `type` isn't recognized as executable (absent/empty, a JavaScript MIME type, or `"module"`) — e.g. `importmap`, `application/json`, or a templating library's custom type — are no longer extracted or re-created at all. These were never executed by the browser regardless of insertion method, so they're left untouched in place instead of being forced through the inline/remote script pipeline.

## 2.35.1-beta.0

### Patch Changes

- Updated dependencies [[`7ac18dc`](https://github.com/adobe/alloy/commit/7ac18dc37a1d42b88a7521bc0fa6c88ea0bfb82c)]:
  - @adobe/alloy-core@1.2.3-beta.0

## 2.35.0

### Minor Changes

- [#1558](https://github.com/adobe/alloy/pull/1558) [`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80) Thanks [@dompuiu](https://github.com/dompuiu)! - Check if ECID from push notification payload matches the ECID from the browser before showing the notification.
  Fix type errors in the push notification component.

### Patch Changes

- [#1557](https://github.com/adobe/alloy/pull/1557) [`191a3d9`](https://github.com/adobe/alloy/commit/191a3d98aa3cf5410e7724a9ff89cae846534fd1) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Preserve author-supplied attributes (such as `class`, `type`, and `data-*`) on remote scripts that Personalization offers inject into the document head, instead of keeping only `src`.

- [#1556](https://github.com/adobe/alloy/pull/1556) [`6e96412`](https://github.com/adobe/alloy/commit/6e9641257bec5077300713d5b14a374d539feb19) Thanks [@dompuiu](https://github.com/dompuiu)! - Fix Push Notifications module so the ECID used to target notifications is persisted reliably: skip sending when no ECID is available, and only cache the subscription details after the ECID is saved so a failed send or storage write self-heals on the next attempt.

- [#1554](https://github.com/adobe/alloy/pull/1554) [`4439c62`](https://github.com/adobe/alloy/commit/4439c622b29341f76631b74286e55c1f77dbfd6a) Thanks [@dompuiu](https://github.com/dompuiu)! - Fix an error in Push notifications module triggered by createNamespacedStorage being undefined.

- [#1524](https://github.com/adobe/alloy/pull/1524) [`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Refactor: browser-specific resources no longer referenced in core

- Updated dependencies [[`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80), [`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15)]:
  - @adobe/alloy-core@1.2.2

## 2.35.0-beta.4

### Minor Changes

- [#1558](https://github.com/adobe/alloy/pull/1558) [`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80) Thanks [@dompuiu](https://github.com/dompuiu)! - Check if ECID from push notification payload matches the ECID from the browser before showing the notification.
  Fix type errors in the push notification component.

### Patch Changes

- Updated dependencies [[`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80)]:
  - @adobe/alloy-core@1.2.2-beta.1

## 2.34.2-beta.3

### Patch Changes

- [#1556](https://github.com/adobe/alloy/pull/1556) [`6e96412`](https://github.com/adobe/alloy/commit/6e9641257bec5077300713d5b14a374d539feb19) Thanks [@dompuiu](https://github.com/dompuiu)! - Fix Push Notifications module so the ECID used to target notifications is persisted reliably: skip sending when no ECID is available, and only cache the subscription details after the ECID is saved so a failed send or storage write self-heals on the next attempt.

## 2.34.2-beta.2

### Patch Changes

- [#1557](https://github.com/adobe/alloy/pull/1557) [`191a3d9`](https://github.com/adobe/alloy/commit/191a3d98aa3cf5410e7724a9ff89cae846534fd1) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Preserve author-supplied attributes (such as `class`, `type`, and `data-*`) on remote scripts that Personalization offers inject into the document head, instead of keeping only `src`.

## 2.34.2-beta.1

### Patch Changes

- [#1554](https://github.com/adobe/alloy/pull/1554) [`4439c62`](https://github.com/adobe/alloy/commit/4439c622b29341f76631b74286e55c1f77dbfd6a) Thanks [@dompuiu](https://github.com/dompuiu)! - Fix an error in Push notifications module triggered by createNamespacedStorage being undefined.

## 2.34.2-beta.0

### Patch Changes

- [#1524](https://github.com/adobe/alloy/pull/1524) [`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Refactor: browser-specific resources no longer referenced in core

- Updated dependencies [[`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15)]:
  - @adobe/alloy-core@1.2.2-beta.0

## 2.34.1

### Patch Changes

- [#1519](https://github.com/adobe/alloy/pull/1519) [`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6) Thanks [@carterworks](https://github.com/carterworks)! - Fixed an issue where event.destinations were missing for customers using commerce personalization without Adobe Journey Optimizer.

- [#1531](https://github.com/adobe/alloy/pull/1531) [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d) Thanks [@carterworks](https://github.com/carterworks)! - manual bump of version number to trigger package release process

- [#1523](https://github.com/adobe/alloy/pull/1523) [`7d4d294`](https://github.com/adobe/alloy/commit/7d4d29435674181a168e89a5e2d0516b4bfab334) Thanks [@carterworks](https://github.com/carterworks)! - Adjust the internal release workflow

- Updated dependencies [[`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6), [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d)]:
  - @adobe/alloy-core@1.2.1

## 2.34.1-beta.1

### Patch Changes

- [#1531](https://github.com/adobe/alloy/pull/1531) [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d) Thanks [@carterworks](https://github.com/carterworks)! - manual bump of version number to trigger package release process

- Updated dependencies [[`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d)]:
  - @adobe/alloy-core@1.2.1-beta.1

## 2.34.1-beta.0

### Patch Changes

- [#1519](https://github.com/adobe/alloy/pull/1519) [`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6) Thanks [@carterworks](https://github.com/carterworks)! - Fixed an issue where event.destinations were missing for customers using commerce personalization without Adobe Journey Optimizer.

- [#1523](https://github.com/adobe/alloy/pull/1523) [`7d4d294`](https://github.com/adobe/alloy/commit/7d4d29435674181a168e89a5e2d0516b4bfab334) Thanks [@carterworks](https://github.com/carterworks)! - Adjust the internal release workflow

- Updated dependencies [[`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6)]:
  - @adobe/alloy-core@1.2.1-beta.0

## 2.34.0

### Minor Changes

- [#1504](https://github.com/adobe/alloy/pull/1504) [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7) Thanks [@ninaceban](https://github.com/ninaceban)! - Added `region` configuration option to the Brand Concierge component. When set, the region is used to route conversation requests to a specific Adobe edge node (e.g. `va7`, `or2`, `irl1`). The Tags extension UI now includes a Region field in the Brand Concierge configuration section.

### Patch Changes

- [#1511](https://github.com/adobe/alloy/pull/1511) [`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Introduced platform services; moved browser-specific logic to browser's platform services

- [#1517](https://github.com/adobe/alloy/pull/1517) [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number, again, to trigger release

- [#1512](https://github.com/adobe/alloy/pull/1512) [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number

- Updated dependencies [[`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4), [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7), [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094), [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced)]:
  - @adobe/alloy-core@1.2.0

## 2.34.0-beta.2

### Patch Changes

- [#1511](https://github.com/adobe/alloy/pull/1511) [`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Introduced platform services; moved browser-specific logic to browser's platform services

- Updated dependencies [[`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4)]:
  - @adobe/alloy-core@1.2.0-beta.2

## 2.34.0-beta.1

### Patch Changes

- [#1517](https://github.com/adobe/alloy/pull/1517) [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number, again, to trigger release

- [#1512](https://github.com/adobe/alloy/pull/1512) [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number

- Updated dependencies [[`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094), [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced)]:
  - @adobe/alloy-core@1.2.0-beta.1

## 2.34.0-beta.0

### Minor Changes

- [#1504](https://github.com/adobe/alloy/pull/1504) [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7) Thanks [@ninaceban](https://github.com/ninaceban)! - Added `region` configuration option to the Brand Concierge component. When set, the region is used to route conversation requests to a specific Adobe edge node (e.g. `va7`, `or2`, `irl1`). The Tags extension UI now includes a Region field in the Brand Concierge configuration section.

### Patch Changes

- Updated dependencies [[`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7)]:
  - @adobe/alloy-core@1.2.0-beta.0

## 2.33.1

### Patch Changes

- [#1500](https://github.com/adobe/alloy/pull/1500) [`6b0e6d1`](https://github.com/adobe/alloy/commit/6b0e6d16243c4a975794660279b729aa553b2196) Thanks [@carterworks](https://github.com/carterworks)! - Fixed an issue where the Context component was being excluded in certain environments

## 2.33.1-beta.0

### Patch Changes

- [#1500](https://github.com/adobe/alloy/pull/1500) [`6b0e6d1`](https://github.com/adobe/alloy/commit/6b0e6d16243c4a975794660279b729aa553b2196) Thanks [@carterworks](https://github.com/carterworks)! - Fixed an issue where the Context component was being excluded in certain environments

## 2.33.0

### Minor Changes

- [#1487](https://github.com/adobe/alloy/pull/1487) [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063) Thanks [@ksakhare2021](https://github.com/ksakhare2021)! - Added support for Advertising organic events: SurferID and hashed client IP are now collected via the everesttech.net pixel and appended to outgoing Experience Events as `_experience.adcloud.stitchId` (XDM) and `query.advertising.stitchIds` (query). A shared iframe call ensures the pixel is loaded only once per page.

- [#1487](https://github.com/adobe/alloy/pull/1487) [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063) Thanks [@ksakhare2021](https://github.com/ksakhare2021)! - Added support for Advertising organic events: All organic events are now attached with Advertising ids (SurferId and HashedIP) in the schema \_experience->adcloud->stitchId.

### Patch Changes

- [#1487](https://github.com/adobe/alloy/pull/1487) [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063) Thanks [@ksakhare2021](https://github.com/ksakhare2021)! - Advertising: emit `_experience.adcloud.stitchId` on outgoing Experience Events containing SurferID and hashed client IP address

- [#1476](https://github.com/adobe/alloy/pull/1476) [`92b0ffd`](https://github.com/adobe/alloy/commit/92b0ffd12dda580ebcfa0575d412bbcf205957be) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Fix param ordering for 3 media analytics bridge methods

- [#1486](https://github.com/adobe/alloy/pull/1486) [`e120399`](https://github.com/adobe/alloy/commit/e12039919c68cd8479e7901e06896272e1f41cc4) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Move browser-specific components (Personalization, Context, Advertising, PushNotifications) from core package to browser package

- [#1494](https://github.com/adobe/alloy/pull/1494) [`447f851`](https://github.com/adobe/alloy/commit/447f851aa09789deaeddc37516ac080fdbc49908) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Register required components (eg context) in browser package

- Updated dependencies [[`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063), [`e120399`](https://github.com/adobe/alloy/commit/e12039919c68cd8479e7901e06896272e1f41cc4), [`259138e`](https://github.com/adobe/alloy/commit/259138eb8743c8a22b60722ceafee7d1aabdb6d5), [`2760287`](https://github.com/adobe/alloy/commit/2760287005308260fe3b5da83a6ce4f8ef6d6635), [`f2a616c`](https://github.com/adobe/alloy/commit/f2a616cfcaaf44020cba6ecb6b623d66ef305017), [`50307a9`](https://github.com/adobe/alloy/commit/50307a9e41ff0173a08b1d52e5ad8fea2f53454d)]:
  - @adobe/alloy-core@1.1.2

## 2.33.0-beta.2

### Minor Changes

- [#1487](https://github.com/adobe/alloy/pull/1487) [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063) Thanks [@ksakhare2021](https://github.com/ksakhare2021)! - Added support for Advertising organic events: SurferID and hashed client IP are now collected via the everesttech.net pixel and appended to outgoing Experience Events as `_experience.adcloud.stitchId` (XDM) and `query.advertising.stitchIds` (query). A shared iframe call ensures the pixel is loaded only once per page.

- [#1487](https://github.com/adobe/alloy/pull/1487) [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063) Thanks [@ksakhare2021](https://github.com/ksakhare2021)! - Added support for Advertising organic events: All organic events are now attached with Advertising ids (SurferId and HashedIP) in the schema \_experience->adcloud->stitchId.

### Patch Changes

- [#1487](https://github.com/adobe/alloy/pull/1487) [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063) Thanks [@ksakhare2021](https://github.com/ksakhare2021)! - Advertising: emit `_experience.adcloud.stitchId` on outgoing Experience Events containing SurferID and hashed client IP address

- Updated dependencies [[`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063)]:
  - @adobe/alloy-core@1.1.2-beta.3

## 2.32.1-beta.1

### Patch Changes

- [#1476](https://github.com/adobe/alloy/pull/1476) [`92b0ffd`](https://github.com/adobe/alloy/commit/92b0ffd12dda580ebcfa0575d412bbcf205957be) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Fix param ordering for 3 media analytics bridge methods

- [#1486](https://github.com/adobe/alloy/pull/1486) [`e120399`](https://github.com/adobe/alloy/commit/e12039919c68cd8479e7901e06896272e1f41cc4) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Move browser-specific components (Personalization, Context, Advertising, PushNotifications) from core package to browser package

- [#1494](https://github.com/adobe/alloy/pull/1494) [`447f851`](https://github.com/adobe/alloy/commit/447f851aa09789deaeddc37516ac080fdbc49908) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Register required components (eg context) in browser package

- Updated dependencies [[`e120399`](https://github.com/adobe/alloy/commit/e12039919c68cd8479e7901e06896272e1f41cc4), [`259138e`](https://github.com/adobe/alloy/commit/259138eb8743c8a22b60722ceafee7d1aabdb6d5), [`f2a616c`](https://github.com/adobe/alloy/commit/f2a616cfcaaf44020cba6ecb6b623d66ef305017)]:
  - @adobe/alloy-core@1.1.2-beta.2

## 2.32.1-beta.0

### Patch Changes

- Updated dependencies [50307a9]
  - @adobe/alloy-core@1.1.2-beta.0

## 2.32.0

### Minor Changes

- f225f28: Create `@adobe/alloy-core` npm package

### Patch Changes

- 3e22bcc: Added a fix so that we keep the sessionId in memory when session sticky is false.

  This will allow users to run different sessions in different tabs.

- 9db9ef5: Added support for `voiceEnabled` option on the `sendConversationEvent` command so the SDK routes requests to the voice subpath on a per-call basis. Included unit test coverage for option validation and voice subpath routing behavior.
- 633f566: Include IANA timezone on the place context
- 00d1187: Add configuration to Brand Concierge, to enable or disable sources data collection.
- 292bb30: Force a patch version
- 366cc96: fixed a packaging issue where certain consumers of the NPM package were unable to use packaged utility functions.
- Updated dependencies [f225f28]
  - @adobe/alloy-core@1.1.1

## 2.32.0-beta.3

### Minor Changes

- f225f28: Create `@adobe/alloy-core` npm package

### Patch Changes

- Updated dependencies [f225f28]
  - @adobe/alloy-core@1.1.1-beta.0

## 2.31.2-beta.2

### Patch Changes

- 292bb30: Force a patch version

## 2.31.2-beta.1

### Patch Changes

- 9db9ef5: Added support for `voiceEnabled` option on the `sendConversationEvent` command so the SDK routes requests to the voice subpath on a per-call basis. Included unit test coverage for option validation and voice subpath routing behavior.

## 2.31.2-beta.0

### Patch Changes

- 3e22bcc: Added a fix so that we keep the sessionId in memory when session sticky is false.

  This will allow users to run different sessions in different tabs.

- 633f566: Include IANA timezone on the place context
- 00d1187: Add configuration to Brand Concierge, to enable or disable sources data collection.

## 2.31.1

### Patch Changes

- [#1442](https://github.com/adobe/alloy/pull/1442) [`e27bf44`](https://github.com/adobe/alloy/commit/e27bf44310fc161c05bd22e7ac3aa0100a5b600d) Thanks [@adhir111](https://github.com/adhir111)! - Added consent gating to the Advertising component to ensure no advertising cookies are written before user consent is resolved.

- [#1443](https://github.com/adobe/alloy/pull/1443) [`5e5b811`](https://github.com/adobe/alloy/commit/5e5b811e02e449e5c3ab82824be0f26a23c14172) Thanks [@carterworks](https://github.com/carterworks)! - Fixed an issue where there are multiple s_kwcid or ef_id parameters in url"

- [#1444](https://github.com/adobe/alloy/pull/1444) [`98cdde5`](https://github.com/adobe/alloy/commit/98cdde510de22e46946261e7dd17ea67921a9ab6) Thanks [@ninaceban](https://github.com/ninaceban)! - Fixed a bug where in Safari the Brand Concierge streams were not parsed

## 2.31.1-beta.2

### Patch Changes

- [#1443](https://github.com/adobe/alloy/pull/1443) [`5e5b811`](https://github.com/adobe/alloy/commit/5e5b811e02e449e5c3ab82824be0f26a23c14172) Thanks [@carterworks](https://github.com/carterworks)! - Fixed an issue where there are multiple s_kwcid or ef_id parameters in url"

## 2.31.1-beta.1

### Patch Changes

- [#1442](https://github.com/adobe/alloy/pull/1442) [`e27bf44`](https://github.com/adobe/alloy/commit/e27bf44310fc161c05bd22e7ac3aa0100a5b600d) Thanks [@adhir111](https://github.com/adhir111)! - Added consent gating to the Advertising component to ensure no advertising cookies are written before user consent is resolved.

## 2.31.1-beta.0

### Patch Changes

- [#1444](https://github.com/adobe/alloy/pull/1444) [`98cdde5`](https://github.com/adobe/alloy/commit/98cdde510de22e46946261e7dd17ea67921a9ab6) Thanks [@ninaceban](https://github.com/ninaceban)! - Fixed a bug where in Safari the Brand Concierge streams were not parsed

## 2.31.0

### Minor Changes

- [#1440](https://github.com/adobe/alloy/pull/1440) [`3c380f7`](https://github.com/adobe/alloy/commit/3c380f7ccde8591246b48502e1134cda68f8aae0) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Add changeset to increment minor version number as we merged in features before using changesets

### Patch Changes

- [#1414](https://github.com/adobe/alloy/pull/1414) [`75780e5`](https://github.com/adobe/alloy/commit/75780e5f0bdae02d15a1898c7739ec0fa62365e1) Thanks [@carterworks](https://github.com/carterworks)! - Migrate the release process to use the changesets tool.

- [#1424](https://github.com/adobe/alloy/pull/1424) [`40e8677`](https://github.com/adobe/alloy/commit/40e8677f953e1919ba1d9967bc7f4e9080413996) Thanks [@dompuiu](https://github.com/dompuiu)! - Do not remove prehiding snippet when one redirect proposition is returned from the server.

- [#1431](https://github.com/adobe/alloy/pull/1431) [`733eb9e`](https://github.com/adobe/alloy/commit/733eb9e4caf8380ba73624d0dbd658c29803f0fa) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Fixed bug where custom code actions were only run once per view.

- [#1429](https://github.com/adobe/alloy/pull/1429) [`3d9d352`](https://github.com/adobe/alloy/commit/3d9d352624a723374e689ae923a3552c89d4e203) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added additional decisioning type events to ignore list for referrer context

- [#1428](https://github.com/adobe/alloy/pull/1428) [`df3265f`](https://github.com/adobe/alloy/commit/df3265f8c977fb7f8c7f007399d957cb705d1bbb) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! -

- [#1433](https://github.com/adobe/alloy/pull/1433) [`0c0f505`](https://github.com/adobe/alloy/commit/0c0f50516e5c9e3b4d018f00517fd88cec8281b1) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Allow enabled: true to be set in config overrides, allow empty objects to overwrite.

- [#1436](https://github.com/adobe/alloy/pull/1436) [`b3767ce`](https://github.com/adobe/alloy/commit/b3767ce72555cf67a93b1910cd1caa8d566be9ce) Thanks [@dompuiu](https://github.com/dompuiu)! - Handle the case when prepartedConfigOverrides returns null.

- [#1427](https://github.com/adobe/alloy/pull/1427) [`2b83909`](https://github.com/adobe/alloy/commit/2b83909ac2dfe7e6845efd04ad5e40a3db7416b9) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fixed regression causing errors when using streaming media events

- [#1437](https://github.com/adobe/alloy/pull/1437) [`2fd9ac8`](https://github.com/adobe/alloy/commit/2fd9ac89019d7eab69d4cdf986f595fb6e0f247e) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! -

## 2.31.0-beta.24

### Minor Changes

- [#1440](https://github.com/adobe/alloy/pull/1440) [`3c380f7`](https://github.com/adobe/alloy/commit/3c380f7ccde8591246b48502e1134cda68f8aae0) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Add changeset to increment minor version number as we merged in features before using changesets

## 2.30.1-beta.23

### Patch Changes

- [#1436](https://github.com/adobe/alloy/pull/1436) [`b3767ce`](https://github.com/adobe/alloy/commit/b3767ce72555cf67a93b1910cd1caa8d566be9ce) Thanks [@dompuiu](https://github.com/dompuiu)! - Handle the case when prepartedConfigOverrides returns null.

- [#1437](https://github.com/adobe/alloy/pull/1437) [`2fd9ac8`](https://github.com/adobe/alloy/commit/2fd9ac89019d7eab69d4cdf986f595fb6e0f247e) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! -

## 2.30.1-beta.22

### Patch Changes

- [#1424](https://github.com/adobe/alloy/pull/1424) [`40e8677`](https://github.com/adobe/alloy/commit/40e8677f953e1919ba1d9967bc7f4e9080413996) Thanks [@dompuiu](https://github.com/dompuiu)! - Do not remove prehiding snippet when one redirect proposition is returned from the server.

- [#1431](https://github.com/adobe/alloy/pull/1431) [`733eb9e`](https://github.com/adobe/alloy/commit/733eb9e4caf8380ba73624d0dbd658c29803f0fa) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Fixed bug where custom code actions were only run once per view.

- [#1429](https://github.com/adobe/alloy/pull/1429) [`3d9d352`](https://github.com/adobe/alloy/commit/3d9d352624a723374e689ae923a3552c89d4e203) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added additional decisioning type events to ignore list for referrer context

- [#1428](https://github.com/adobe/alloy/pull/1428) [`df3265f`](https://github.com/adobe/alloy/commit/df3265f8c977fb7f8c7f007399d957cb705d1bbb) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! -

- [#1433](https://github.com/adobe/alloy/pull/1433) [`0c0f505`](https://github.com/adobe/alloy/commit/0c0f50516e5c9e3b4d018f00517fd88cec8281b1) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Allow enabled: true to be set in config overrides, allow empty objects to overwrite.

- [#1427](https://github.com/adobe/alloy/pull/1427) [`2b83909`](https://github.com/adobe/alloy/commit/2b83909ac2dfe7e6845efd04ad5e40a3db7416b9) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fixed regression causing errors when using streaming media events

## 2.30.1-beta.21

### Patch Changes

- [#1414](https://github.com/adobe/alloy/pull/1414) [`75780e5`](https://github.com/adobe/alloy/commit/75780e5f0bdae02d15a1898c7739ec0fa62365e1) Thanks [@carterworks](https://github.com/carterworks)! - Migrate the release process to use the changesets tool.
