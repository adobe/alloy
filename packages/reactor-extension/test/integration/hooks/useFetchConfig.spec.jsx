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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import fetchConfig from "../../../src/view/configuration/utils/fetchConfig";
import { useFetchConfig } from "../../../src/view/components/overrides/hooks";

vi.mock("../../../src/view/configuration/utils/fetchConfig", () => ({
  default: vi.fn(),
}));

const baseOptions = {
  authOrgId: "org",
  configOrgId: "org",
  imsAccess: "token",
  edgeConfigId: "ds1",
  sandbox: "prod",
};

describe("useFetchConfig", () => {
  let requestCache;

  beforeEach(() => {
    vi.mocked(fetchConfig).mockReset();
    requestCache = new Map();
  });

  it("loads the settings and stops loading", async () => {
    vi.mocked(fetchConfig).mockResolvedValue({
      data: { settings: { a: 1 } },
    });
    const { result } = await renderHook(() =>
      useFetchConfig({ ...baseOptions, requestCache }),
    );
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.result).toEqual({ a: 1 });
    expect(result.current.error).toBeNull();
  });

  it("does not fetch when the org ids differ", async () => {
    const { result } = await renderHook(() =>
      useFetchConfig({ ...baseOptions, configOrgId: "other", requestCache }),
    );
    expect(fetchConfig).not.toHaveBeenCalled();
    expect(result.current).toEqual({
      result: null,
      isLoading: false,
      error: null,
    });
  });

  it("does not fetch without an access token", async () => {
    await renderHook(() =>
      useFetchConfig({ ...baseOptions, imsAccess: "", requestCache }),
    );
    expect(fetchConfig).not.toHaveBeenCalled();
  });

  it("shares one request per cache key", async () => {
    vi.mocked(fetchConfig).mockResolvedValue({ data: { settings: {} } });
    const { result: firstResult } = await renderHook(() =>
      useFetchConfig({ ...baseOptions, requestCache }),
    );
    const { result: secondResult } = await renderHook(() =>
      useFetchConfig({ ...baseOptions, requestCache }),
    );
    await vi.waitFor(() => {
      expect(firstResult.current.isLoading).toBe(false);
      expect(secondResult.current.isLoading).toBe(false);
    });
    expect(fetchConfig).toHaveBeenCalledTimes(1);
  });

  it("reports an error", async () => {
    const failure = new Error("nope");
    vi.mocked(fetchConfig).mockRejectedValue(failure);
    const { result } = await renderHook(() =>
      useFetchConfig({ ...baseOptions, requestCache }),
    );
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.error).toBe(failure);
    expect(result.current.result).toBeNull();
  });

  it("ignores a response that arrives after the key changed", async () => {
    let resolveFirst;
    vi.mocked(fetchConfig)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveFirst = resolve;
        }),
      )
      .mockResolvedValueOnce({ data: { settings: { id: "second" } } });
    const { result, rerender } = await renderHook(
      (props) => useFetchConfig({ ...baseOptions, requestCache, ...props }),
      { initialProps: { edgeConfigId: "first" } },
    );
    await rerender({ edgeConfigId: "second" });
    await vi.waitFor(() => {
      expect(result.current.result).toEqual({ id: "second" });
    });
    resolveFirst({ data: { settings: { id: "first" } } });
    await Promise.resolve();
    expect(result.current.result).toEqual({ id: "second" });
  });

  it("reports loading, not an empty result, when re-enabled", async () => {
    vi.mocked(fetchConfig).mockResolvedValue({ data: { settings: { a: 1 } } });
    const { result, rerender } = await renderHook(
      (props) => useFetchConfig({ ...baseOptions, requestCache, ...props }),
      { initialProps: {} },
    );
    await vi.waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    await rerender({ imsAccess: "" });
    expect(result.current.result).toBeNull();
    expect(result.current.isLoading).toBe(false);
    await rerender({ imsAccess: "token" });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.result).toEqual({ a: 1 });
  });

  it("does not show the previous key's error for a new key", async () => {
    vi.mocked(fetchConfig)
      .mockRejectedValueOnce(new Error("nope"))
      .mockResolvedValueOnce({ data: { settings: { ok: true } } });
    const { result, rerender } = await renderHook(
      (props) => useFetchConfig({ ...baseOptions, requestCache, ...props }),
      { initialProps: { edgeConfigId: "bad" } },
    );
    await vi.waitFor(() => {
      expect(result.current.error).not.toBeNull();
    });
    await rerender({ edgeConfigId: "good" });
    expect(result.current.error).toBeNull();
    await vi.waitFor(() => {
      expect(result.current.result).toEqual({ ok: true });
    });
  });
});
