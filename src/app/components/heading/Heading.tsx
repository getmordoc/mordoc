/*
 * A heading in a page, with a link icon that copies its URL.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type React from 'react';
import { useState } from 'react';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import styles from './Heading.module.css';

interface HeadingProps {
  id: string;
  level: number;
  children?: React.ReactNode;
}

function LinkIcon() {
  return (
    <svg
      width="0.75em"
      height="0.75em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

/**
 * A heading, h1 to h6, with a link icon that shows on hover. The icon is an
 * `<a href="#id">`, so the browser puts the heading in the URL and scrolls to
 * it, below the header thanks to `scroll-margin-top` in
 * Typography.module.css. A click also copies the URL and shows "Copied".
 */
export function Heading({ id, level, children }: HeadingProps) {
  const [copied, setCopied] = useState(false);
  const t = useUiStrings();
  const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

  function handleClick(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.pushState(null, '', `#${id}`);
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <Tag id={id} className={styles.heading}>
      {children}
      <a
        href={`#${id}`}
        onClick={handleClick}
        className={styles.anchor}
        aria-label={t.heading.copyLinkLabel}
      >
        <LinkIcon />
        {copied && <span className={styles.tooltip}>{t.heading.copiedTooltip}</span>}
      </a>
    </Tag>
  );
}

export default Heading;
