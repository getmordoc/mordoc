/*
 * The `cardGrid` tag: a grid of cards.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type React from 'react';
import styles from './CardGrid.module.css';

interface CardGridProps {
  cols?: string;
  children?: React.ReactNode;
}

/**
 * A grid of cards with `cols` columns, 1 to `CARD_GRID_MAX_COLUMNS` and 3 by
 * default, set as the CSS variable `--cols`. Narrower screens show fewer
 * columns.
 */
export function CardGrid({ cols, children }: CardGridProps) {
  return (
    <div className={styles.cardGrid} style={{ '--cols': cols } as React.CSSProperties}>
      {children}
    </div>
  );
}

export default CardGrid;
