/*
 * The `columns` tag: columns of equal width side by side.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { ReactNode } from 'react';
import styles from './Columns.module.css';

interface ColumnsProps {
  divider?: boolean;
  children?: ReactNode;
}

/**
 * Columns of equal width, as many as it has `Column`s, so there is no count
 * to keep in step. `divider` draws a line between them.
 */
export function Columns({ divider = false, children }: ColumnsProps) {
  return <div className={`${styles.columns} ${divider ? styles.divided : ''}`}>{children}</div>;
}

export default Columns;
