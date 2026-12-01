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

import { describe, it, expect, vi } from "vitest";
import once from "../../../../src/view/utils/once";

describe("once", () => {
  it("should call the function only once and return the first result", () => {
    const fn = vi.fn(() => Math.random());
    const wrapped = once(fn);
    const first = wrapped();
    expect(wrapped()).toBe(first);
    expect(wrapped()).toBe(first);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it("should pass arguments and preserve this", () => {
    const fn = vi.fn(function (a, b) {
      return { self: this, sum: a + b };
    });
    const wrapped = once(fn);
    const ctx = {};
    const result = wrapped.call(ctx, 1, 2);
    expect(result).toEqual({ self: ctx, sum: 3 });
    expect(fn).toHaveBeenCalledWith(1, 2);
  });
});
