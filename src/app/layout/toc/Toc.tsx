/*
 * The table of contents of an article, which marks the heading in view.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { TocEntry } from '../../../types/content.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import styles from './Toc.module.css';

interface TocProps {
  items: TocEntry[];
}

/** The headings of an article; the one in view is marked, and a click scrolls to it. */
export function Toc({ items }: TocProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const t = useUiStrings();

  useEffect(() => {
    if (items.length === 0) return;

    observerRef.current?.disconnect();

    const headingIds = items.map((item) => item.id);
    const headerHeight = document.querySelector('header')?.offsetHeight ?? 64;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      {
        rootMargin: `-${headerHeight + 16}px 0px -80% 0px`,
        threshold: 0,
      },
    );

    for (const id of headingIds) {
      const el = document.getElementById(id);
      if (el) observerRef.current.observe(el);
    }

    return () => {
      observerRef.current?.disconnect();
    };
  }, [items]);

  function handleClick(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    // The headings' `scroll-margin-top` in Typography.module.css keeps them
    // below the header.
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.pushState(null, '', `#${id}`);
  }

  if (items.length === 0) return null;

  return (
    <nav className={styles.toc} aria-label={t.toc.onThisPage}>
      <p className={styles.heading}>{t.toc.onThisPage}</p>
      <ul className={styles.list}>
        {items.map((entry) => (
          <li key={entry.id} className={styles.item}>
            <a
              href={`#${entry.id}`}
              data-level={entry.level}
              className={`${styles.link} ${activeId === entry.id ? styles.active : ''}`}
              onClick={(e) => handleClick(e, entry.id)}
            >
              {entry.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
