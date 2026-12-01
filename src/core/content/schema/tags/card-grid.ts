/*
 * The Markdoc schema of the `cardGrid` tag: a grid of cards.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/** The most columns a card grid can have; more makes the cards too narrow. */
export const CARD_GRID_MAX_COLUMNS = 4;

/**
 * `{% cardGrid cols="3" %}...{% /cardGrid %}`, with `card` tags. `cols` is 1
 * to `CARD_GRID_MAX_COLUMNS`, 3 by default; Markdoc allows no other value, so
 * the component can use it as it is. Narrower screens show fewer columns.
 */
export const cardGrid: Schema = {
  render: 'CardGrid',
  inline: false,
  children: ['tag'],
  attributes: {
    cols: {
      type: String,
      default: '3',
      matches: Array.from({ length: CARD_GRID_MAX_COLUMNS }, (_, i) => String(i + 1)),
    },
  },
};
