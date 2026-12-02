# @adobe/alloy-node

## 0.2.4-beta.2

### Patch Changes

- [#1650](https://github.com/adobe/alloy/pull/1650) [`c28fa49`](https://github.com/adobe/alloy/commit/c28fa4975db6454df11e44e3e7b6dae1e3500fb9) Thanks [@carterworks](https://github.com/carterworks)! - Eliminate the legacy `__VERSION__` build-time placeholder across all packages and emit static version modules into published `dist/` output. `@adobe/alloy-core`, `@adobe/alloy`, `@adobe/alloy-node`, and the Tags extension always report real semver versions, and downstream bundlers such as Rollup no longer require `@rollup/plugin-json` to consume `@adobe/alloy` or `@adobe/alloy-core`.
- Updated dependencies [[`c28fa49`](https://github.com/adobe/alloy/commit/c28fa4975db6454df11e44e3e7b6dae1e3500fb9)]:
  - @adobe/alloy-core@1.5.0-beta.2

## 0.2.4-beta.1

### Patch Changes

- Updated dependencies [[`7162959`](https://github.com/adobe/alloy/commit/7162959cc6d7d1e7451729581f2dd924e497018b), [`7162959`](https://github.com/adobe/alloy/commit/7162959cc6d7d1e7451729581f2dd924e497018b)]:
  - @adobe/alloy-core@1.5.0-beta.1

## 0.2.4-beta.0

### Patch Changes

- Updated dependencies [[`669af1b`](https://github.com/adobe/alloy/commit/669af1b988e34899d75d271271e3d273b0c651a1)]:
  - @adobe/alloy-core@1.4.2-beta.0

## 0.2.3

### Patch Changes

- [#1629](https://github.com/adobe/alloy/pull/1629) [`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1) Thanks [@carterworks](https://github.com/carterworks)! - Use the platform-provided SDK version consistently in XDM implementation details, library info, rules, and media metadata. This fixes npm installations reporting the literal `__VERSION__` placeholder without changing package entry points.

  Platform services expose the optional version as `libraryVersion`. Library info continues to accept the legacy `libraryVersionOverride` field for compatibility with existing Node SDK releases.

- Updated dependencies [[`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1)]:
  - @adobe/alloy-core@1.4.1

## 0.2.3-beta.0

### Patch Changes

- [#1629](https://github.com/adobe/alloy/pull/1629) [`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1) Thanks [@carterworks](https://github.com/carterworks)! - Use the platform-provided SDK version consistently in XDM implementation details, library info, rules, and media metadata. This fixes npm installations reporting the literal `__VERSION__` placeholder without changing package entry points.

  Platform services expose the optional version as `libraryVersion`. Library info continues to accept the legacy `libraryVersionOverride` field for compatibility with existing Node SDK releases.

- Updated dependencies [[`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1)]:
  - @adobe/alloy-core@1.4.1-beta.0

## 0.2.2

### Patch Changes

- Updated dependencies [[`d3c9bc0`](https://github.com/adobe/alloy/commit/d3c9bc096b9b4fc9090b98efe34288b517f46957), [`6002ced`](https://github.com/adobe/alloy/commit/6002ced1f334c3c120548d8ae45f4f2e92fb1971), [`4015990`](https://github.com/adobe/alloy/commit/401599025180f5a4e1aa5dade59b9be11517042b), [`d4a93ca`](https://github.com/adobe/alloy/commit/d4a93ca4e62e10329520c6bfbf57a41d89b726f0)]:
  - @adobe/alloy-core@1.4.0

## 0.2.2-beta.1

### Patch Changes

- Updated dependencies [[`d3c9bc0`](https://github.com/adobe/alloy/commit/d3c9bc096b9b4fc9090b98efe34288b517f46957)]:
  - @adobe/alloy-core@1.4.0-beta.1

## 0.2.2-beta.0

### Patch Changes

- Updated dependencies [[`6002ced`](https://github.com/adobe/alloy/commit/6002ced1f334c3c120548d8ae45f4f2e92fb1971)]:
  - @adobe/alloy-core@1.3.2-beta.0

## 0.2.1

### Patch Changes

- Updated dependencies [[`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613), [`81f5979`](https://github.com/adobe/alloy/commit/81f5979294ae1ab572150fc1d0c969b9644f69e0), [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0)]:
  - @adobe/alloy-core@1.3.1

## 0.2.1-beta.0

### Patch Changes

- Updated dependencies [[`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613), [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0)]:
  - @adobe/alloy-core@1.3.1-beta.0

## 0.2.0

### Minor Changes

- [#1571](https://github.com/adobe/alloy/pull/1571) [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fixed `getLibraryInfo()` returning the literal, unreplaced `"__VERSION__"` build placeholder in Node (it now reports `@adobe/alloy-node`'s own version, the same way `implementationDetails.version` already did).

  Added `edgeCredentials` (OAuth Server-to-Server) to `configure()`. When present, `sendEvent()` authenticates against the Edge Network Server API (v2) instead of the standard unauthenticated endpoint — verified against a real credentialed project. `setConsent`/`getIdentity` continue to use the standard v1 endpoint regardless, since the Server API has no v2 equivalent for those actions. An authenticated `sendEvent()` requires an explicit primary identity in the event (`xdm.identityMap`), since there's no browser cookie for Edge Network to resolve identity from server-to-server.

  In `@adobe/alloy-node`, `edgeCredentials` is **required**, not optional — Node runs in a trusted, client-controlled environment, so `configure()` rejects if it's missing rather than falling back to the unauthenticated v1 endpoint. (It remains optional, and generally inadvisable, in the browser bundle, where shipping a client secret defeats the point of it being a secret.)

  `@adobe/alloy-node`'s `configure()` also now rejects `defaultConsent: "pending"`. Node has no equivalent of a browser page's lifetime to hold a pending consent decision across separate HTTP requests — a pending `sendEvent()`/`getIdentity()` on one `forRequest()` call could only ever be released by a `setConsent()` on that exact same call, never by a later request for the same visitor, which was a footgun rather than a usable feature. Use `"in"` or `"out"`, and gate calling `sendEvent()`/`setConsent()` on your own persisted consent decision instead.

### Patch Changes

- Updated dependencies [[`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d), [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24), [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24)]:
  - @adobe/alloy-core@1.3.0

## 0.2.0-beta.0

### Minor Changes

- [#1571](https://github.com/adobe/alloy/pull/1571) [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fixed `getLibraryInfo()` returning the literal, unreplaced `"__VERSION__"` build placeholder in Node (it now reports `@adobe/alloy-node`'s own version, the same way `implementationDetails.version` already did).

  Added `edgeCredentials` (OAuth Server-to-Server) to `configure()`. When present, `sendEvent()` authenticates against the Edge Network Server API (v2) instead of the standard unauthenticated endpoint — verified against a real credentialed project. `setConsent`/`getIdentity` continue to use the standard v1 endpoint regardless, since the Server API has no v2 equivalent for those actions. An authenticated `sendEvent()` requires an explicit primary identity in the event (`xdm.identityMap`), since there's no browser cookie for Edge Network to resolve identity from server-to-server.

  In `@adobe/alloy-node`, `edgeCredentials` is **required**, not optional — Node runs in a trusted, client-controlled environment, so `configure()` rejects if it's missing rather than falling back to the unauthenticated v1 endpoint. (It remains optional, and generally inadvisable, in the browser bundle, where shipping a client secret defeats the point of it being a secret.)

  `@adobe/alloy-node`'s `configure()` also now rejects `defaultConsent: "pending"`. Node has no equivalent of a browser page's lifetime to hold a pending consent decision across separate HTTP requests — a pending `sendEvent()`/`getIdentity()` on one `forRequest()` call could only ever be released by a `setConsent()` on that exact same call, never by a later request for the same visitor, which was a footgun rather than a usable feature. Use `"in"` or `"out"`, and gate calling `sendEvent()`/`setConsent()` on your own persisted consent decision instead.

### Patch Changes

- Updated dependencies [[`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24), [`28a2c3c`](https://github.com/adobe/alloy/commit/28a2c3c901b8f5f260669d2da45b5155fe2cee24)]:
  - @adobe/alloy-core@1.3.0-beta.0

## 0.1.0

### Minor Changes

- [#1561](https://github.com/adobe/alloy/pull/1561) [`7ac18dc`](https://github.com/adobe/alloy/commit/7ac18dc37a1d42b88a7521bc0fa6c88ea0bfb82c) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Created MVP for node package

- [#1564](https://github.com/adobe/alloy/pull/1564) [`34fab83`](https://github.com/adobe/alloy/commit/34fab83b4aa76fc7c1c023c47a1bd5a7f968082d) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added Consent and a minimal Context component to the Node SDK. `setConsent` is now available (scoped per-visitor), and every event now carries `implementationDetails`. `forRequest({ request })` accepts the real incoming HTTP request to forward the visitor's `User-Agent`/`Accept-Language` headers to Edge Network and derive `web.webPageDetails.URL` from the `Referer` header.

### Patch Changes

- Updated dependencies [[`7ac18dc`](https://github.com/adobe/alloy/commit/7ac18dc37a1d42b88a7521bc0fa6c88ea0bfb82c), [`80257dc`](https://github.com/adobe/alloy/commit/80257dcb4f313cd602126371e448d1648507805a), [`34fab83`](https://github.com/adobe/alloy/commit/34fab83b4aa76fc7c1c023c47a1bd5a7f968082d)]:
  - @adobe/alloy-core@1.2.3

## 0.1.0-beta.1

### Minor Changes

- [#1564](https://github.com/adobe/alloy/pull/1564) [`34fab83`](https://github.com/adobe/alloy/commit/34fab83b4aa76fc7c1c023c47a1bd5a7f968082d) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added Consent and a minimal Context component to the Node SDK. `setConsent` is now available (scoped per-visitor), and every event now carries `implementationDetails`. `forRequest({ request })` accepts the real incoming HTTP request to forward the visitor's `User-Agent`/`Accept-Language` headers to Edge Network and derive `web.webPageDetails.URL` from the `Referer` header.

### Patch Changes

- Updated dependencies [[`34fab83`](https://github.com/adobe/alloy/commit/34fab83b4aa76fc7c1c023c47a1bd5a7f968082d)]:
  - @adobe/alloy-core@1.2.3-beta.2

## 1.0.0-beta.0

### Major Changes

- [#1561](https://github.com/adobe/alloy/pull/1561) [`7ac18dc`](https://github.com/adobe/alloy/commit/7ac18dc37a1d42b88a7521bc0fa6c88ea0bfb82c) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Created MVP for node package

### Patch Changes

- Updated dependencies [[`7ac18dc`](https://github.com/adobe/alloy/commit/7ac18dc37a1d42b88a7521bc0fa6c88ea0bfb82c)]:
  - @adobe/alloy-core@1.2.3-beta.0

## 0.0.3

### Patch Changes

- Updated dependencies [[`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80), [`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15)]:
  - @adobe/alloy-core@1.2.2

## 0.0.3-beta.0

### Patch Changes

- Updated dependencies [[`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15)]:
  - @adobe/alloy-core@1.2.2-beta.0

## 0.0.2

### Patch Changes

- Updated dependencies [[`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6), [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d)]:
  - @adobe/alloy-core@1.2.1

## 0.0.2-beta.0

### Patch Changes

- Updated dependencies [[`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6)]:
  - @adobe/alloy-core@1.2.1-beta.0

## 0.0.1

### Patch Changes

- Updated dependencies [[`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4), [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7), [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094), [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced)]:
  - @adobe/alloy-core@1.2.0

## 0.0.1-beta.0

### Patch Changes

- Updated dependencies [[`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7)]:
  - @adobe/alloy-core@1.2.0-beta.0
