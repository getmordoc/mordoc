/*
 * The Markdoc schema of the `accordion` tag: a section the reader can open
 * and close.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * `{% accordion title="..." %}...{% /accordion %}`: the reader clicks the
 * title to open or close it. It takes the same content as a page, also other
 * tags, and works on its own or inside `accordions`.
 */
export const accordion: Schema = {
  render: 'Accordion',
  inline: false,
  children: ['heading', 'paragraph', 'list', 'fence', 'blockquote', 'tag', 'hr'],
  attributes: {
    title: { type: String, required: true },
    defaultOpen: { type: Boolean, default: false },
  },
};
