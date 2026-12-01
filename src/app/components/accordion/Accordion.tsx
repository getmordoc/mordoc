/*
 * The `accordion` tag: a section the reader can open and close.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useContext } from 'react';
import type { ReactNode } from 'react';
import { AccordionsContext } from './accordions-context.js';
import styles from './Accordion.module.css';

interface AccordionProps {
  title: string;
  defaultOpen?: boolean;
  children?: ReactNode;
}

function ChevronIcon() {
  return (
    <svg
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
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/**
 * A section with a title the reader clicks to open or close it. It takes the
 * same content as a page, also other tags. On its own it opens and closes by
 * itself; inside `Accordions`, one item is open at a time.
 *
 * It is a `<details>` with a `<summary>`, so the keyboard and screen readers
 * work, also without the script. `defaultOpen` only sets whether it starts
 * open; after that, the browser opens and closes it.
 */
export function Accordion({ title, defaultOpen = false, children }: AccordionProps) {
  const group = useContext(AccordionsContext);
  const name = group?.name;

  return (
    <details
      className={`${styles.accordion} ${group ? styles.grouped : styles.standalone}`}
      open={defaultOpen}
      name={name}
    >
      <summary className={styles.summary}>
        <span className={styles.title}>{title}</span>
        <span className={styles.chevron}>
          <ChevronIcon />
        </span>
      </summary>
      <div className={styles.content}>{children}</div>
    </details>
  );
}

export default Accordion;
