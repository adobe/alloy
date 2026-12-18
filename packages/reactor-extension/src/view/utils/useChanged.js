/*
Copyright 2022 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

import { useRef, useEffect } from "react";

/**
 * React hook for only running the effect when the dependencies have changed
 * since the previous render. The effect is not executed on mount, including
 * the extra mount effect pass under StrictMode.
 */
const useChanged = (effect, dependencies) => {
  const previousRef = useRef(dependencies);
  const isMountRef = useRef(true);
  useEffect(() => {
    const previous = previousRef.current;
    const isMount = isMountRef.current;
    isMountRef.current = false;
    if (isMount && !dependencies) {
      return;
    }
    previousRef.current = dependencies;
    if (
      previous &&
      dependencies &&
      previous.length === dependencies.length &&
      previous.every((dep, i) => Object.is(dep, dependencies[i]))
    ) {
      return;
    }
    effect();
    // The dependencies are supplied by the caller, so they cannot be listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencies);
};

export default useChanged;
