/*
 * The breadcrumb trail above the title of an article or an API page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { Link } from 'react-router';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import type { BreadcrumbEntry } from './useBreadcrumb.js';
import styles from './Breadcrumb.module.css';

function BreadcrumbSep() {
  return (
    <span className={styles.sep} aria-hidden="true">
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </span>
  );
}

/** The breadcrumb trail of `useBreadcrumbEntries`, above the title of an article or an API page. */
export function Breadcrumb({ entries }: { entries: BreadcrumbEntry[] }) {
  const t = useUiStrings();
  if (entries.length === 0) return null;
  const lastIndex = entries.length - 1;
  return (
    <nav className={styles.breadcrumb} aria-label={t.breadcrumb.ariaLabel}>
      {entries.map((entry, i) => {
        const isCurrent = i === lastIndex;
        return (
          <span key={i} className={styles.item}>
            {i > 0 && <BreadcrumbSep />}
            {isCurrent ? (
              <span className={styles.current} aria-current="page">
                {entry.label}
              </span>
            ) : entry.path !== undefined ? (
              <Link to={entry.path} className={styles.link}>
                {entry.label}
              </Link>
            ) : (
              <span className={styles.muted}>{entry.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
