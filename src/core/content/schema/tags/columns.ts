/*
 * The Markdoc schema of the `columns` tag: columns of equal width side by
 * side.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * Columns side by side, as many as it has `column` tags. `divider` draws a
 * line between them. On a narrow screen, the columns stack.
 *
 * ```
 * {% columns %}
 *   {% column %}...{% /column %}
 *   {% column %}...{% /column %}
 * {% /columns %}
 * ```
 */
export const columns: Schema = {
  render: 'Columns',
  inline: false,
  children: ['tag'],
  attributes: {
    divider: { type: Boolean, default: false },
  },
};
