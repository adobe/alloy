#!/usr/bin/env node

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

import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

export const cleanPaths = (patterns, cwd = process.cwd()) => {
  for (const pattern of patterns) {
    const matches = fs.globSync(pattern, { cwd });
    const targets = matches.length ? matches : [pattern];
    for (const target of targets) {
      fs.rmSync(path.resolve(cwd, target), { recursive: true, force: true });
    }
  }
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  cleanPaths(process.argv.slice(2));
}
