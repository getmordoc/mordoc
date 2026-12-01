/*
 * The light or dark mode, the same for every part that uses it, and kept in
 * the browser.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'mordoc-theme';
const listeners = new Set<() => void>();

function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {}
  return 'light';
}

let currentTheme: Theme = readStoredTheme();
let domSynced = false;

function syncDom(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  localStorage.setItem(STORAGE_KEY, theme);
}

function subscribe(listener: () => void) {
  if (!domSynced) {
    // The first subscriber puts the stored theme on the page.
    syncDom(currentTheme);
    domSynced = true;
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return currentTheme;
}

function getServerSnapshot(): Theme {
  return 'light';
}

/** Changes the theme and notifies every {@link useTheme} subscriber. */
export function setTheme(theme: Theme) {
  if (theme === currentTheme) return;
  currentTheme = theme;
  syncDom(theme);
  for (const listener of listeners) listener();
}

/**
 * The current theme, the same for every caller: the header picks its logo
 * with it, and the switch shows it, so a change shows in both.
 */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
