/*
Copyright 2021 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";

// The packaged extension runs this file from its own node_modules, and @adobe/alloy does not export its rollup config.
import {
  typeScriptSourcePlugins,
  sourceExportConditions,
  // eslint-disable-next-line import/no-relative-packages -- file path is deliberate, see above
} from "./node_modules/@adobe/alloy/rollup.config.js";

export default [
  {
    input: "src/lib/alloy.js",
    output: [
      {
        file: "temp/alloy.js",
      },
    ],
    plugins: [
      ...typeScriptSourcePlugins(),
      resolve({
        preferBuiltins: false,
        mainFields: ["module", "main", "browser"],
        exportConditions: sourceExportConditions,
      }),
      commonjs(),
    ],
    external: ["@adobe/reactor-query-string"],
  },
];
