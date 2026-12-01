/*
 * The Markdoc schema of the `callout` tag: a box for a note, tip, warning or
 * danger.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * `{% callout type="note" title="..." %}...{% /callout %}`. It takes no
 * headings or images, so a callout stays short.
 */
export const callout: Schema = {
  render: 'Callout',
  inline: false,
  children: ['paragraph', 'list', 'fence', 'blockquote'],
  attributes: {
    type: { type: String, default: 'note', matches: ['note', 'warning', 'danger', 'tip'] },
    title: { type: String },
  },
};
