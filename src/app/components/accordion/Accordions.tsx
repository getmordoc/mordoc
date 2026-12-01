/*
 * The `accordions` tag: a group of accordions of which one is open at a
 * time.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useId } from 'react';
import type { ReactNode } from 'react';
import { AccordionsContext } from './accordions-context.js';
import styles from './Accordions.module.css';

interface AccordionsProps {
  children?: ReactNode;
}

/**
 * A group of `Accordion`s in one box, with lines between them, of which one is
 * open at a time: they share a `<details name="...">`, so the browser closes
 * the others when one opens, without script. `useId()` makes the name, so
 * two groups on a page never share one.
 */
export function Accordions({ children }: AccordionsProps) {
  const name = useId();

  return (
    <div className={styles.accordions}>
      <AccordionsContext.Provider value={{ name }}>{children}</AccordionsContext.Provider>
    </div>
  );
}

export default Accordions;
