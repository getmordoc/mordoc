/*
 * The table of contents of an article, which marks the heading in view.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  const navRef = useRef<HTMLElement>(null);
  const clickScrollingRef = useRef(false);
  const quietTimerRef = useRef<number | undefined>(undefined);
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

  // A click scrolls the article past the headings between, and each is marked
  // for a moment; following them would make the box jump away from the entry
  // the reader clicked. The quiet time ends once the article has stopped: no
  // `scroll` event for 150 ms (`scrollend` isn't sent by every Safari version).
  const endClickScrollingSoon = useCallback(() => {
    window.clearTimeout(quietTimerRef.current);
    quietTimerRef.current = window.setTimeout(() => {
      clickScrollingRef.current = false;
    }, 150);
  }, []);

  useEffect(() => {
    function onScroll() {
      if (clickScrollingRef.current) endClickScrollingSoon();
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(quietTimerRef.current);
    };
  }, [endClickScrollingSoon]);

  // A table of contents taller than its box would mark entries out of sight.
  // Only the box scrolls, not the window: `scrollIntoView` would scroll every
  // scrollable ancestor. The box is the <nav>'s parent, `.tocArea` in
  // Content.tsx. Running only when the marking moves leaves a box scrolled by
  // hand where the reader put it.
  useEffect(() => {
    if (clickScrollingRef.current) return;
    const box = navRef.current?.parentElement;
    const link = navRef.current?.querySelector<HTMLElement>(`.${styles.active}`);
    if (!box || !link) return;
    // The first entry shows the box's top too, with the title above it.
    if (link === navRef.current?.querySelector('a')) {
      if (box.scrollTop > 0) box.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const linkRect = link.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    if (linkRect.bottom > boxRect.bottom) {
      box.scrollBy({ top: linkRect.bottom - boxRect.bottom, behavior: 'smooth' });
    } else if (linkRect.top < boxRect.top) {
      box.scrollBy({ top: linkRect.top - boxRect.top, behavior: 'smooth' });
    }
  }, [activeId]);

  function handleClick(e: React.MouseEvent<HTMLAnchorElement>, id: string) {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    clickScrollingRef.current = true;
    endClickScrollingSoon();
    // The headings' `scroll-margin-top` in Typography.module.css keeps them
    // below the header.
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.pushState(null, '', `#${id}`);
  }

  if (items.length === 0) return null;

  return (
    <nav ref={navRef} className={styles.toc} aria-label={t.toc.onThisPage}>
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
