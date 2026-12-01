/*
 * The Markdoc schema of the `advancedImage` tag: an image with a caption that
 * opens larger when clicked.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * `{% advancedImage src="..." alt="..." caption="..." /%}`. It is a `<figure>`,
 * which HTML doesn't allow inside a paragraph, so it stands on its own line.
 *
 * It has a `caption`, not a `title`, because the caption shows under the
 * image, where a `title` shows only on hover.
 */
export const advancedImage: Schema = {
  render: 'AdvancedImage',
  children: [],
  inline: false,
  attributes: {
    src: { type: String, required: true },
    alt: { type: String },
    caption: { type: String },
  },
};
