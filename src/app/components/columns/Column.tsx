/*
 * The `column` tag: one column inside `columns`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { ReactNode } from 'react';
import styles from './Column.module.css';

interface ColumnProps {
  children?: ReactNode;
}

/** One column inside `Columns`, with the same content as a page. On its own, it is a plain block. */
export function Column({ children }: ColumnProps) {
  return <div className={styles.column}>{children}</div>;
}

export default Column;
