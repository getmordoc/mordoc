/*
 * The search field in the header, which opens the search.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useEffect, useState } from 'react';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import styles from './SearchBar.module.css';

export function SearchBar({ onOpen }: { onOpen: () => void }) {
  const [shortcut, setShortcut] = useState('Ctrl K');
  const t = useUiStrings();

  // The server has no `navigator`, so it starts as 'Ctrl K', the same in the
  // server and the browser, and becomes '⌘K' on a Mac after mounting.
  useEffect(() => {
    if (/Mac|iPod|iPhone|iPad/.test(navigator.platform)) {
      setShortcut('⌘K');
    }
  }, []);

  return (
    <button type="button" className={styles.searchBar} onClick={onOpen}>
      <svg
        className={styles.icon}
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <span className={styles.placeholder}>{t.search.placeholder}</span>
      <kbd className={styles.kbd}>{shortcut}</kbd>
    </button>
  );
}
