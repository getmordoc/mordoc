/*
 * The Markdoc schema of the `image` tag: an image whose `src` can be a
 * variable.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * `{% image src=$VAR alt="..." /%}`. Markdoc doesn't fill in a variable in
 * `![alt]($VAR)`, so an image with a variable uses this tag. It shows the same
 * `Image` component as `![alt](src)`, and takes no content.
 */
export const image: Schema = {
  render: 'Image',
  inline: undefined,
  children: [],
  attributes: {
    src: { type: String, required: true },
    alt: { type: String },
    title: { type: String },
  },
};
