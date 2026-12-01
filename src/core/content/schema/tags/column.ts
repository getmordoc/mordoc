/*
 * The Markdoc schema of the `column` tag: one column inside `columns`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/** `{% column %}...{% /column %}`, inside `columns`. It takes the same content as a page. */
export const column: Schema = {
  render: 'Column',
  inline: false,
  children: ['heading', 'paragraph', 'list', 'fence', 'blockquote', 'tag', 'hr'],
};
