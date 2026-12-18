/*
Copyright 2025 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import { defineConfig } from "vitest/config";
import { sourceConditionResolve } from "@adobe/alloy-vitest-config";
import { coreTestProjects } from "./packages/core/vitest.projects";
import { browserTestProjects } from "./packages/browser/vitest.projects";
import { reactorExtensionTestProjects } from "./packages/reactor-extension/vitest.projects";

const isCi = !!process.env.CI;

export default defineConfig({
  test: {
    projects: [
      ...coreTestProjects,
      ...browserTestProjects,
      ...reactorExtensionTestProjects,
      {
        extends: false,
        ...sourceConditionResolve,
        test: {
          name: "node/unit",
          include: ["packages/node/test/unit/**/*.{test,spec}.?(c|m)[jt]s?(x)"],
          environment: "node",
        },
      },
      {
        extends: false,
        test: {
          name: "node/package",
          include: [
            "packages/node/test/package/**/*.{test,spec}.?(c|m)[jt]s?(x)",
          ],
          environment: "node",
          // Reuses core's built dist/, so run after core/package.
          sequence: { groupOrder: 2 },
        },
      },
      // Node integration tests are excluded from base test commands so other
      // tests don't need credentials to run. Run explicitly with
      // `pnpm run test:node-integration`.
      {
        extends: false,
        ...sourceConditionResolve,
        test: {
          name: "node-integration",
          include: [
            "packages/node/test/integration/**/*.{test,spec}.?(c|m)[jt]s?(x)",
          ],
          isolate: false,
          pool: "threads",
          environment: "node",
          // Vite's first-run optimizeDeps bundling can push the initial
          // module load past the 5s default when the full suite runs all
          // projects in parallel
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
      {
        extends: false,
        ...sourceConditionResolve,
        test: {
          name: "scripts",
          include: [
            "scripts/**/*.{test,spec}.?(c|m)[jt]s?(x)",
            "packages/*/scripts/**/*.{test,spec}.?(c|m)[jt]s?(x)",
          ],
          isolate: false,
          pool: "threads",
          environment: "node",
        },
      },
    ],

    coverage: {
      include: ["packages/*/src/**/*"],
      reporter: isCi ? ["lcov"] : ["lcov", "html", "text"],
    },
  },
});
