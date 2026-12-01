/*
 * The Markdoc schema of the `hero` tag: the large banner at the top of a
 * landing page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * With an `image`, the text and the image stand side by side; without, the
 * text is centered. `background` is an image: the colors come from the
 * site's styles. Buttons go inside it.
 *
 * ```
 * {% hero title="..." description="..." image="..." background="..." %}
 *   {% button path="..." %}Label{% /button %}
 * {% /hero %}
 * ```
 */
export const hero: Schema = {
  render: 'Hero',
  inline: false,
  children: ['tag', 'paragraph'],
  attributes: {
    title: { type: String, required: true },
    titleAccent: { type: String },
    description: { type: String },
    image: { type: String },
    background: { type: String },
  },
};
