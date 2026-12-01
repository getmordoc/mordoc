/*
 * The Markdoc schema of a Markdown image, `![alt](src)`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/** A Markdown image becomes the `Image` component, a plain `<img>`. */
export const image: Schema = {
  render: 'Image',
  attributes: {
    src: { type: String },
    alt: { type: String },
    title: { type: String },
  },
};
