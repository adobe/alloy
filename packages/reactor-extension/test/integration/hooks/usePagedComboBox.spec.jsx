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

import { describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import usePagedComboBox from "../../../src/view/utils/usePagedComboBox";

const getKey = (item) => item.id;
const getLabel = (item) => item.name;
const a = { id: "a", name: "Alpha" };
const b = { id: "b", name: "Beta" };

const render = (options) =>
  renderHook(() => usePagedComboBox({ getKey, getLabel, ...options }));

describe("usePagedComboBox", () => {
  it("loads the first page when none is provided", async () => {
    const loadItems = vi
      .fn()
      .mockResolvedValue({ items: [a, b], cursor: null });
    const { result } = await render({ loadItems });
    await vi.waitFor(() => {
      expect(result.current.items).toEqual([a, b]);
    });
    expect(result.current.loadingState).toBe("idle");
    expect(loadItems).toHaveBeenCalledTimes(1);
  });

  it("does not load when a first page is provided", async () => {
    const loadItems = vi.fn();
    const { result } = await render({ loadItems, firstPage: [a] });
    expect(result.current.items).toEqual([a]);
    expect(loadItems).not.toHaveBeenCalled();
  });

  it("starts with the default selected item", async () => {
    const { result } = await render({
      loadItems: vi.fn(),
      firstPage: [a, b],
      defaultSelectedItem: b,
    });
    expect(result.current.selectedItem).toBe(b);
    expect(result.current.inputValue).toBe("Beta");
  });

  it("selects an item and shows its label", async () => {
    const { result } = await render({
      loadItems: vi.fn(),
      firstPage: [a, b],
    });
    result.current.onSelectionChange("b");
    await vi.waitFor(() => {
      expect(result.current.selectedItem).toBe(b);
    });
    expect(result.current.inputValue).toBe("Beta");
  });

  it("filters while typing and restores unfiltered items when cleared", async () => {
    const loadItems = vi.fn(async ({ filterText }) => ({
      items: filterText ? [b] : [a, b],
      cursor: null,
    }));
    const { result } = await render({ loadItems, firstPage: [a, b] });
    result.current.onInputChange("Be");
    await vi.waitFor(() => {
      expect(result.current.items).toEqual([b]);
    });
    result.current.onInputChange("");
    await vi.waitFor(() => {
      expect(result.current.items).toEqual([a, b]);
    });
  });

  it("restores the selected label when the menu closes while filtering", async () => {
    const { result } = await render({
      loadItems: vi.fn().mockResolvedValue({ items: [b], cursor: null }),
      firstPage: [a, b],
      defaultSelectedItem: a,
    });
    result.current.onInputChange("zzz");
    await vi.waitFor(() => {
      expect(result.current.inputValue).toBe("zzz");
    });
    result.current.onOpenChange(false);
    await vi.waitFor(() => {
      expect(result.current.inputValue).toBe("Alpha");
    });
    expect(result.current.items).toEqual([a, b]);
  });

  it("clears the selection and reloads", async () => {
    const loadItems = vi.fn().mockResolvedValue({ items: [a], cursor: null });
    const { result } = await render({
      loadItems,
      firstPage: [a, b],
      defaultSelectedItem: a,
    });
    result.current.clear();
    await vi.waitFor(() => {
      expect(result.current.selectedItem).toBeNull();
    });
    expect(result.current.inputValue).toBe("");
    await vi.waitFor(() => {
      expect(loadItems).toHaveBeenCalled();
    });
  });

  it("loads more pages using the cursor", async () => {
    const loadItems = vi.fn(async ({ cursor }) =>
      cursor ? { items: [b], cursor: null } : { items: [a], cursor: "next" },
    );
    const { result } = await render({ loadItems });
    await vi.waitFor(() => {
      expect(result.current.items).toEqual([a]);
    });
    result.current.onLoadMore();
    await vi.waitFor(() => {
      expect(result.current.items).toEqual([a, b]);
    });
  });

  it("uses the latest loadItems after a re-render", async () => {
    const first = vi.fn().mockResolvedValue({ items: [a], cursor: null });
    const second = vi.fn().mockResolvedValue({ items: [b], cursor: null });
    const { result, rerender } = await renderHook(
      ({ loadItems }) =>
        usePagedComboBox({ getKey, getLabel, loadItems, firstPage: [a] }),
      { initialProps: { loadItems: first } },
    );
    await rerender({ loadItems: second });
    result.current.onInputChange("B");
    await vi.waitFor(() => {
      expect(second).toHaveBeenCalled();
    });
    expect(first).not.toHaveBeenCalled();
  });
});
