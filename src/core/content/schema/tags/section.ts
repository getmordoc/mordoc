/*
 * The Markdoc schema of the `section` tag: a block of a landing page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * `{% section title="..." background="/images/foo.jpg" %}...{% /section %}`.
 * `title` is shown as an `<h2>`. `background` is an image: the color comes
 * from `--section-bg` in the site's styles.
 */
export const section: Schema = {
  render: 'Section',
  inline: false,
  children: ['heading', 'paragraph', 'list', 'fence', 'blockquote', 'tag', 'hr'],
  attributes: {
    title: { type: String },
    background: { type: String },
  },
};
