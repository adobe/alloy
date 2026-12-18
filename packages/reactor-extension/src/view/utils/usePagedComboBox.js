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

import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import createPagedLoader, { IDLE } from "./createPagedLoader";

// The latest state is kept in this closure, outside React, so event handlers
// and loader callbacks can read it right after writing it, without waiting for
// a render. Every change is published to `publish`, which is what the
// component renders from.
const createStore = ({
  initialView,
  publish,
  firstPage,
  firstPageCursor,
  getKey,
  getLabel,
  loadItems,
}) => {
  let accessors = { getKey, getLabel };
  let latest = initialView;
  let isFiltered = false;
  let hasLoadedFirstPage = false;

  const update = (changes) => {
    latest = { ...latest, ...changes };
    publish(latest);
  };

  const unfilteredLoader = createPagedLoader({
    firstPage,
    firstPageCursor,
    loadItems,
    setData: ({ items, state }) => {
      if (!isFiltered) {
        update({ items, loadingState: state });
      }
    },
  });
  const filteredLoader = createPagedLoader({
    loadItems,
    setData: ({ items, state }) => {
      if (isFiltered) {
        update({ items, loadingState: state });
      }
    },
  });

  const getItem = (key) => {
    // Sometimes getItem is called with a key that doesn't match an item in
    // the items, but instead matches the currently selected item.
    // For example, if a user changes the filter text and then blurs off the ComboBox
    // without selecting a new item, onSelectionChange will be called with the key
    // of the item that was already selected. However, our list of items
    // may not contain the item that's selected. This would occur for example,
    // if the user typed "X" and our currently selected item didn't have an
    // X in its label, then the user blurred off the ComboBox. In this case,
    // our list of items would only contain items that have an X in their label.
    // For this reason, we _also_ need to check our currently selected item.
    const { selectedItem, items } = latest;
    if (selectedItem && accessors.getKey(selectedItem) === key) {
      return selectedItem;
    }
    return items.find((item) => key === accessors.getKey(item));
  };

  return {
    // Called after every render because accessors and loadItems may change.
    configure: (newAccessors, loadItemsFn) => {
      accessors = newAccessors;
      unfilteredLoader.setLoadItems(loadItemsFn);
      filteredLoader.setLoadItems(loadItemsFn);
    },
    // Effects run twice under StrictMode; only request the first page once.
    load: () => {
      if (!hasLoadedFirstPage) {
        hasLoadedFirstPage = true;
        unfilteredLoader.reload();
      }
    },
    clear: () => {
      isFiltered = false;
      update({ selectedItem: null, inputValue: "" });
      unfilteredLoader.reload();
    },
    onInputChange: (inputText) => {
      update({ inputValue: inputText });
      if (inputText === "") {
        // if the whole input text is blanked out, show the saved unfiltered results.
        isFiltered = false;
        unfilteredLoader.activate();
      } else {
        isFiltered = true;
        filteredLoader.filter(inputText, latest.items);
      }
    },
    onSelectionChange: (key) => {
      const newlySelectedItem = getItem(key);
      isFiltered = false;
      update({
        selectedItem: newlySelectedItem,
        inputValue: accessors.getLabel(newlySelectedItem),
      });
      unfilteredLoader.activate();
    },
    onOpenChange: (isOpen) => {
      // When the menu opens there is nothing to change because we already have the
      // unfiltered items as the current state. However, when the menu closes and
      // we were in filtered mode, we need to reset back to unfiltered mode.
      if (!isOpen && isFiltered) {
        isFiltered = false;
        update({ inputValue: accessors.getLabel(latest.selectedItem) });
        unfilteredLoader.activate();
      }
    },
    onLoadMore: () => {
      if (isFiltered) {
        filteredLoader.loadMore();
      } else {
        unfilteredLoader.loadMore();
      }
    },
  };
};

const usePagedComboBox = ({
  defaultSelectedItem,
  loadItems,
  getKey,
  getLabel,
  firstPage,
  firstPageCursor,
}) => {
  const [view, setView] = useState(() => ({
    items: firstPage || [],
    selectedItem: defaultSelectedItem || null,
    inputValue: defaultSelectedItem ? getLabel(defaultSelectedItem) : "",
    loadingState: IDLE,
  }));
  const [store] = useState(() =>
    createStore({
      initialView: view,
      publish: setView,
      firstPage,
      firstPageCursor,
      getKey,
      getLabel,
      loadItems,
    }),
  );

  // A layout effect, so the store is up to date before any child effect or
  // event handler can use it.
  useLayoutEffect(() => {
    store.configure({ getKey, getLabel }, loadItems);
  });

  const loadFirstPage = useEffectEvent(() => {
    // if firstPage wasn't already loaded, go ahead and load it.
    if (!firstPage) {
      store.load();
    }
  });
  useEffect(() => {
    loadFirstPage();
  }, []);

  return {
    ...view,
    clear: store.clear,
    onInputChange: store.onInputChange,
    onSelectionChange: store.onSelectionChange,
    onOpenChange: store.onOpenChange,
    onLoadMore: store.onLoadMore,
  };
};

export default usePagedComboBox;
