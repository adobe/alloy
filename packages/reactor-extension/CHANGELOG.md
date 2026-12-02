# reactor-extension-alloy

## 2.40.0-beta.4

### Patch Changes

- [#1650](https://github.com/adobe/alloy/pull/1650) [`c28fa49`](https://github.com/adobe/alloy/commit/c28fa4975db6454df11e44e3e7b6dae1e3500fb9) Thanks [@carterworks](https://github.com/carterworks)! - Eliminate the legacy `__VERSION__` build-time placeholder across all packages and emit static version modules into published `dist/` output. `@adobe/alloy-core`, `@adobe/alloy`, `@adobe/alloy-node`, and the Tags extension always report real semver versions, and downstream bundlers such as Rollup no longer require `@rollup/plugin-json` to consume `@adobe/alloy` or `@adobe/alloy-core`.
- Updated dependencies [[`c28fa49`](https://github.com/adobe/alloy/commit/c28fa4975db6454df11e44e3e7b6dae1e3500fb9)]:
  - @adobe/alloy@2.38.0-beta.2

## 2.40.0-beta.3

### Minor Changes

- [#1608](https://github.com/adobe/alloy/pull/1608) [`da1a8f4`](https://github.com/adobe/alloy/commit/da1a8f49e614d10487ba1f99ee40ebe98eac0c41) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Added a "Use server-side timestamp" checkbox to the context options in the extension configuration. It is off by default. When you check it, Web SDK leaves `xdm.timestamp` out of the events it sends to Edge Network, and Edge Network stamps each event with its own time instead of the visitor's device clock. Media events sent after a session starts keep the device time. To see the checkbox, select "Specific context information".

## 2.39.2-beta.2

### Patch Changes

- Updated dependencies [[`7162959`](https://github.com/adobe/alloy/commit/7162959cc6d7d1e7451729581f2dd924e497018b)]:
  - @adobe/alloy@2.38.0-beta.1

## 2.39.2-beta.1

### Patch Changes

- [#1632](https://github.com/adobe/alloy/pull/1632) [`bf23176`](https://github.com/adobe/alloy/commit/bf23176291b0b658f40a03594a4f7f49c0ecd143) Thanks [@carterworks](https://github.com/carterworks)! - Fixed slow typing in the extension views. Each keystroke used to re-render the whole form, taking roughly 140–210ms in the extension configuration; fields now update on their own, at around 8–15ms per keystroke. Validation errors in lists, such as metadata and header rows, now appear on the row that caused them.

## 2.39.2-beta.0

### Patch Changes

- Updated dependencies [[`669af1b`](https://github.com/adobe/alloy/commit/669af1b988e34899d75d271271e3d273b0c651a1)]:
  - @adobe/alloy@2.38.0-beta.0

## 2.39.1

### Patch Changes

- Updated dependencies [[`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1)]:
  - @adobe/alloy@2.37.1

## 2.39.1-beta.0

### Patch Changes

- Updated dependencies [[`b78cb3e`](https://github.com/adobe/alloy/commit/b78cb3ec5f03db81aa005ae1c9c678d8cb8e0ca1)]:
  - @adobe/alloy@2.37.1-beta.0

## 2.39.0

### Minor Changes

- [#1616](https://github.com/adobe/alloy/pull/1616) [`82946d6`](https://github.com/adobe/alloy/commit/82946d6c3211513f9b856925e4988abcf2e4cc40) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Added an "Advertising" field to the top of the Adobe Advertising section of the extension configuration. Choose Enabled (the default), Disabled, or a data element that returns `true` or `false`. Disabled turns off the Advertising component at runtime using the Web SDK `advertising.enabled` option, without removing it from your build, and hides the other advertising fields. To remove the advertising code from the library instead, uncheck Advertising under Build options.

- [#1619](https://github.com/adobe/alloy/pull/1619) [`f43ed9e`](https://github.com/adobe/alloy/commit/f43ed9e96f71e44284d6c002dc5aa9b36d018bac) Thanks [@carterworks](https://github.com/carterworks)! - Fixed Staging and Development datastream fields disappearing from the extension configuration when their saved sandbox was missing or no longer available.

  Each environment now always shows a single datastream field, replacing the "Choose from list" and "Enter values" options and the sandbox pickers. In this field you can choose a datastream from any sandbox you have access to (grouped by sandbox and searchable by name or ID), type a datastream ID, or select a data element. Datastream overrides in actions use the same field.

  Saved datastream IDs and data elements are kept as entered. When a saved datastream is found, its sandbox is filled in or corrected automatically. Datastream overrides no longer save which input method was used.

### Patch Changes

- Updated dependencies [[`fb2d750`](https://github.com/adobe/alloy/commit/fb2d7501268b8b9692a4eda70533da7fdeb181bb)]:
  - @adobe/alloy@2.37.0

## 2.39.0-beta.4

### Minor Changes

- [#1619](https://github.com/adobe/alloy/pull/1619) [`f43ed9e`](https://github.com/adobe/alloy/commit/f43ed9e96f71e44284d6c002dc5aa9b36d018bac) Thanks [@carterworks](https://github.com/carterworks)! - Fixed Staging and Development datastream fields disappearing from the extension configuration when their saved sandbox was missing or no longer available.

  Each environment now always shows a single datastream field, replacing the "Choose from list" and "Enter values" options and the sandbox pickers. In this field you can choose a datastream from any sandbox you have access to (grouped by sandbox and searchable by name or ID), type a datastream ID, or select a data element. Datastream overrides in actions use the same field.

  Saved datastream IDs and data elements are kept as entered. When a saved datastream is found, its sandbox is filled in or corrected automatically. Datastream overrides no longer save which input method was used.

## 2.39.0-beta.3

### Minor Changes

- [#1616](https://github.com/adobe/alloy/pull/1616) [`82946d6`](https://github.com/adobe/alloy/commit/82946d6c3211513f9b856925e4988abcf2e4cc40) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Added an "Advertising" field to the top of the Adobe Advertising section of the extension configuration. Choose Enabled (the default), Disabled, or a data element that returns `true` or `false`. Disabled turns off the Advertising component at runtime using the Web SDK `advertising.enabled` option, without removing it from your build, and hides the other advertising fields. To remove the advertising code from the library instead, uncheck Advertising under Build options.

## 2.38.3-beta.2

### Patch Changes

- Updated dependencies [[`fb2d750`](https://github.com/adobe/alloy/commit/fb2d7501268b8b9692a4eda70533da7fdeb181bb)]:
  - @adobe/alloy@2.37.0-beta.2

## 2.38.3-beta.1

### Patch Changes

- Updated dependencies []:
  - @adobe/alloy@2.36.2-beta.1

## 2.38.3-beta.0

### Patch Changes

- Updated dependencies []:
  - @adobe/alloy@2.36.2-beta.0

## 2.38.2

### Patch Changes

- Updated dependencies [[`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613), [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0)]:
  - @adobe/alloy@2.36.1

## 2.38.2-beta.0

### Patch Changes

- Updated dependencies [[`3d6416e`](https://github.com/adobe/alloy/commit/3d6416ebaee0121933f453cc3e006e19cf7e5613), [`20570ba`](https://github.com/adobe/alloy/commit/20570bae426ca15d454171b7a6991c66670089e0)]:
  - @adobe/alloy@2.36.1-beta.0

## 2.38.1

### Patch Changes

- Updated dependencies [[`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d)]:
  - @adobe/alloy@2.36.0

## 2.38.1-beta.1

### Patch Changes

- Updated dependencies [[`9ab23ec`](https://github.com/adobe/alloy/commit/9ab23ece86f06800463c6d62aef99736d5590f0d)]:
  - @adobe/alloy@2.36.0-beta.1

## 2.38.1-beta.0

### Patch Changes

- Updated dependencies []:
  - @adobe/alloy@2.35.2-beta.0

## 2.38.0

### Minor Changes

- [#1566](https://github.com/adobe/alloy/pull/1566) [`1dd0ebd`](https://github.com/adobe/alloy/commit/1dd0ebdfadef1126fd31c160b3f6b79a513ca1f4) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Add UI for the Brand Concierge `conversation.transferCookies` configuration option (an array of first-party cookie names) to the Tags extension configuration view and manifest.

### Patch Changes

- Updated dependencies [[`dde0fe1`](https://github.com/adobe/alloy/commit/dde0fe189dc15b58dca21459af7b7c747fc5acb9)]:
  - @adobe/alloy@2.35.1

## 2.38.0-beta.2

### Minor Changes

- [#1566](https://github.com/adobe/alloy/pull/1566) [`1dd0ebd`](https://github.com/adobe/alloy/commit/1dd0ebdfadef1126fd31c160b3f6b79a513ca1f4) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Add UI for the Brand Concierge `conversation.transferCookies` configuration option (an array of first-party cookie names) to the Tags extension configuration view and manifest.

## 2.37.2-beta.1

### Patch Changes

- Updated dependencies [[`dde0fe1`](https://github.com/adobe/alloy/commit/dde0fe189dc15b58dca21459af7b7c747fc5acb9)]:
  - @adobe/alloy@2.35.1-beta.1

## 2.37.2-beta.0

### Patch Changes

- Updated dependencies []:
  - @adobe/alloy@2.35.1-beta.0

## 2.37.1

### Patch Changes

- Updated dependencies [[`191a3d9`](https://github.com/adobe/alloy/commit/191a3d98aa3cf5410e7724a9ff89cae846534fd1), [`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80), [`6e96412`](https://github.com/adobe/alloy/commit/6e9641257bec5077300713d5b14a374d539feb19), [`4439c62`](https://github.com/adobe/alloy/commit/4439c622b29341f76631b74286e55c1f77dbfd6a), [`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15)]:
  - @adobe/alloy@2.35.0

## 2.37.1-beta.4

### Patch Changes

- Updated dependencies [[`f72ec8f`](https://github.com/adobe/alloy/commit/f72ec8f8380474fb4e4acf0b9856645a7a1efc80)]:
  - @adobe/alloy@2.35.0-beta.4

## 2.37.1-beta.3

### Patch Changes

- Updated dependencies [[`6e96412`](https://github.com/adobe/alloy/commit/6e9641257bec5077300713d5b14a374d539feb19)]:
  - @adobe/alloy@2.34.2-beta.3

## 2.37.1-beta.2

### Patch Changes

- Updated dependencies [[`191a3d9`](https://github.com/adobe/alloy/commit/191a3d98aa3cf5410e7724a9ff89cae846534fd1)]:
  - @adobe/alloy@2.34.2-beta.2

## 2.37.1-beta.1

### Patch Changes

- Updated dependencies [[`4439c62`](https://github.com/adobe/alloy/commit/4439c622b29341f76631b74286e55c1f77dbfd6a)]:
  - @adobe/alloy@2.34.2-beta.1

## 2.37.1-beta.0

### Patch Changes

- Updated dependencies [[`3d5faef`](https://github.com/adobe/alloy/commit/3d5faef53f88eb19ac6b87d13e699addb7978c15)]:
  - @adobe/alloy@2.34.2-beta.0

## 2.37.0

### Minor Changes

- [#1513](https://github.com/adobe/alloy/pull/1513) [`c18d24d`](https://github.com/adobe/alloy/commit/c18d24d47120d69f4a32ea6b0d6f1dae8a4e1115) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added a "Property actions" section to the extension configuration view with a "Repair stale data element references" button. The button scans every action in the current property that belongs to this extension and repairs any reference to a data element that no longer exists on the property by matching on the saved data element name. Progress is reported in a dialog that can be hidden (the operation continues) and reopened; results are surfaced as a summary with per-action detail for anything that could not be repaired automatically.

### Patch Changes

- [#1531](https://github.com/adobe/alloy/pull/1531) [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d) Thanks [@carterworks](https://github.com/carterworks)! - manual bump of version number to trigger package release process

- [#1523](https://github.com/adobe/alloy/pull/1523) [`7d4d294`](https://github.com/adobe/alloy/commit/7d4d29435674181a168e89a5e2d0516b4bfab334) Thanks [@carterworks](https://github.com/carterworks)! - Adjust the internal release workflow

- [#1513](https://github.com/adobe/alloy/pull/1513) [`c18d24d`](https://github.com/adobe/alloy/commit/c18d24d47120d69f4a32ea6b0d6f1dae8a4e1115) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added 'repair all (property-wide) data element references' to extension configuration

- [#1521](https://github.com/adobe/alloy/pull/1521) [`b9cf8fe`](https://github.com/adobe/alloy/commit/b9cf8fecc6c13f5eb76086dc20b45e36bc19f6e8) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fix variablestore key confusion

- Updated dependencies [[`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6), [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d), [`7d4d294`](https://github.com/adobe/alloy/commit/7d4d29435674181a168e89a5e2d0516b4bfab334)]:
  - @adobe/alloy@2.34.1

## 2.37.0-beta.2

### Minor Changes

- [#1513](https://github.com/adobe/alloy/pull/1513) [`c18d24d`](https://github.com/adobe/alloy/commit/c18d24d47120d69f4a32ea6b0d6f1dae8a4e1115) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added a "Property actions" section to the extension configuration view with a "Repair stale data element references" button. The button scans every action in the current property that belongs to this extension and repairs any reference to a data element that no longer exists on the property by matching on the saved data element name. Progress is reported in a dialog that can be hidden (the operation continues) and reopened; results are surfaced as a summary with per-action detail for anything that could not be repaired automatically.

### Patch Changes

- [#1513](https://github.com/adobe/alloy/pull/1513) [`c18d24d`](https://github.com/adobe/alloy/commit/c18d24d47120d69f4a32ea6b0d6f1dae8a4e1115) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Added 'repair all (property-wide) data element references' to extension configuration

## 2.36.1-beta.1

### Patch Changes

- [#1531](https://github.com/adobe/alloy/pull/1531) [`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d) Thanks [@carterworks](https://github.com/carterworks)! - manual bump of version number to trigger package release process

- Updated dependencies [[`109e2c4`](https://github.com/adobe/alloy/commit/109e2c4975e9eb35e11a9c0f21f402690eb1408d)]:
  - @adobe/alloy@2.34.1-beta.1

## 2.36.1-beta.0

### Patch Changes

- [#1523](https://github.com/adobe/alloy/pull/1523) [`7d4d294`](https://github.com/adobe/alloy/commit/7d4d29435674181a168e89a5e2d0516b4bfab334) Thanks [@carterworks](https://github.com/carterworks)! - Adjust the internal release workflow

- [#1521](https://github.com/adobe/alloy/pull/1521) [`b9cf8fe`](https://github.com/adobe/alloy/commit/b9cf8fecc6c13f5eb76086dc20b45e36bc19f6e8) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Fix variablestore key confusion

- Updated dependencies [[`7c15a87`](https://github.com/adobe/alloy/commit/7c15a87b4fc252d10e3f0e3b79b8bf2f87472af6), [`7d4d294`](https://github.com/adobe/alloy/commit/7d4d29435674181a168e89a5e2d0516b4bfab334)]:
  - @adobe/alloy@2.34.1-beta.0

## 2.36.0

### Minor Changes

- [#1504](https://github.com/adobe/alloy/pull/1504) [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7) Thanks [@ninaceban](https://github.com/ninaceban)! - Added `region` configuration option to the Brand Concierge component. When set, the region is used to route conversation requests to a specific Adobe edge node (e.g. `va7`, `or2`, `irl1`). The Tags extension UI now includes a Region field in the Brand Concierge configuration section.

### Patch Changes

- [#1503](https://github.com/adobe/alloy/pull/1503) [`4a03659`](https://github.com/adobe/alloy/commit/4a0365923776ac96854e00176f9affc7f42cb727) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Find and update stale data element ID reference on first open of Update Variable action

- [#1517](https://github.com/adobe/alloy/pull/1517) [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number, again, to trigger release

- [#1512](https://github.com/adobe/alloy/pull/1512) [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number

- Updated dependencies [[`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4), [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7), [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094), [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced)]:
  - @adobe/alloy@2.34.0

## 2.36.0-beta.3

### Patch Changes

- Updated dependencies [[`543a0e9`](https://github.com/adobe/alloy/commit/543a0e9f7ddbcd0a79885dfba8e0539a8bcf4cf4)]:
  - @adobe/alloy@2.34.0-beta.2

## 2.36.0-beta.2

### Patch Changes

- [#1517](https://github.com/adobe/alloy/pull/1517) [`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number, again, to trigger release

- [#1512](https://github.com/adobe/alloy/pull/1512) [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced) Thanks [@carterworks](https://github.com/carterworks)! - Bump version number

- Updated dependencies [[`44042df`](https://github.com/adobe/alloy/commit/44042df84fd4c003567e64aa3d03f6c94c33e094), [`601b4a8`](https://github.com/adobe/alloy/commit/601b4a8dcb964880fe7da518484a301891cabced)]:
  - @adobe/alloy@2.34.0-beta.1

## 2.36.0-beta.1

### Patch Changes

- [#1503](https://github.com/adobe/alloy/pull/1503) [`4a03659`](https://github.com/adobe/alloy/commit/4a0365923776ac96854e00176f9affc7f42cb727) Thanks [@Spencer-Smith](https://github.com/Spencer-Smith)! - Find and update stale data element ID reference on first open of Update Variable action

## 2.36.0-beta.0

### Minor Changes

- [#1504](https://github.com/adobe/alloy/pull/1504) [`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7) Thanks [@ninaceban](https://github.com/ninaceban)! - Added `region` configuration option to the Brand Concierge component. When set, the region is used to route conversation requests to a specific Adobe edge node (e.g. `va7`, `or2`, `irl1`). The Tags extension UI now includes a Region field in the Brand Concierge configuration section.

### Patch Changes

- Updated dependencies [[`676b653`](https://github.com/adobe/alloy/commit/676b6535c7a17ef5879d2abff539ba721fc61bc7)]:
  - @adobe/alloy@2.34.0-beta.0

## 2.35.1

### Patch Changes

- Updated dependencies [[`6b0e6d1`](https://github.com/adobe/alloy/commit/6b0e6d16243c4a975794660279b729aa553b2196)]:
  - @adobe/alloy@2.33.1

## 2.35.1-beta.0

### Patch Changes

- Updated dependencies [[`6b0e6d1`](https://github.com/adobe/alloy/commit/6b0e6d16243c4a975794660279b729aa553b2196)]:
  - @adobe/alloy@2.33.1-beta.0

## 2.35.0

### Minor Changes

- [#1488](https://github.com/adobe/alloy/pull/1488) [`151cbf6`](https://github.com/adobe/alloy/commit/151cbf662ad260052dd66d20d5cbbead81fdd2f1) Thanks [@dompuiu](https://github.com/dompuiu)! - Remove the beta flag from the Advertising and Push notifications modules.

### Patch Changes

- [#1483](https://github.com/adobe/alloy/pull/1483) [`0dc581a`](https://github.com/adobe/alloy/commit/0dc581ad14b058e951e7a3f50947cb40263f0d7d) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Update extension integration tests and remove placeholders from components that do not support them

- [#1492](https://github.com/adobe/alloy/pull/1492) [`b50a444`](https://github.com/adobe/alloy/commit/b50a44477d4b7621d3c01267f0ccb6c6febf8e28) Thanks [@dompuiu](https://github.com/dompuiu)! - Do not show errors on push notifications fields when shown for the first time after validation.

- Updated dependencies [[`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063), [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063), [`92b0ffd`](https://github.com/adobe/alloy/commit/92b0ffd12dda580ebcfa0575d412bbcf205957be), [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063), [`e120399`](https://github.com/adobe/alloy/commit/e12039919c68cd8479e7901e06896272e1f41cc4), [`447f851`](https://github.com/adobe/alloy/commit/447f851aa09789deaeddc37516ac080fdbc49908)]:
  - @adobe/alloy@2.33.0

## 2.35.0-beta.2

### Patch Changes

- Updated dependencies [[`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063), [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063), [`e271e7a`](https://github.com/adobe/alloy/commit/e271e7aaab319a711465d7728503e7f3cd399063)]:
  - @adobe/alloy@2.33.0-beta.2

## 2.35.0-beta.1

### Minor Changes

- [#1488](https://github.com/adobe/alloy/pull/1488) [`151cbf6`](https://github.com/adobe/alloy/commit/151cbf662ad260052dd66d20d5cbbead81fdd2f1) Thanks [@dompuiu](https://github.com/dompuiu)! - Remove the beta flag from the Advertising and Push notifications modules.

### Patch Changes

- [#1492](https://github.com/adobe/alloy/pull/1492) [`b50a444`](https://github.com/adobe/alloy/commit/b50a44477d4b7621d3c01267f0ccb6c6febf8e28) Thanks [@dompuiu](https://github.com/dompuiu)! - Do not show errors on push notifications fields when shown for the first time after validation.

- Updated dependencies [[`92b0ffd`](https://github.com/adobe/alloy/commit/92b0ffd12dda580ebcfa0575d412bbcf205957be), [`e120399`](https://github.com/adobe/alloy/commit/e12039919c68cd8479e7901e06896272e1f41cc4), [`447f851`](https://github.com/adobe/alloy/commit/447f851aa09789deaeddc37516ac080fdbc49908)]:
  - @adobe/alloy@2.32.1-beta.1

## 2.34.3-beta.0

### Patch Changes

- [#1483](https://github.com/adobe/alloy/pull/1483) [`0dc581a`](https://github.com/adobe/alloy/commit/0dc581ad14b058e951e7a3f50947cb40263f0d7d) Thanks [@jonsnyder](https://github.com/jonsnyder)! - Update extension integration tests and remove placeholders from components that do not support them

## 2.34.2

### Patch Changes

- Moved into the adobe/alloy monorepo.
