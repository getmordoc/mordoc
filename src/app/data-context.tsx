/*
 * The context through which every part of the app reads the site's data.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { createContext, useContext } from 'react';
import type { ShellData } from '../types/pipeline.js';

/**
 * The site's `ShellData`: settings, navigation and the list of pages.
 * `main.tsx` makes it from the virtual modules, and `entry-server.tsx` gets
 * it in `render()`, so the components work the same in the browser and on
 * the server. It is null outside the provider, so `useMordocData()` throws
 * there.
 */
export const MordocDataContext = createContext<ShellData | null>(null);

/**
 * The site's `ShellData`. It throws outside the provider, which both entries
 * put around the whole app, so the error points at the cause.
 */
export function useMordocData(): ShellData {
  const value = useContext(MordocDataContext);
  if (value === null) {
    throw new Error(
      'mordoc: useMordocData() called outside <MordocDataContext.Provider>. ' +
        'Both main.tsx and entry-server.tsx must wrap the React tree in the provider.',
    );
  }
  return value;
}
