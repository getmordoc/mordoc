/*
 * The Markdoc schema of the `clip` tag: a short, silent video that loops, in
 * place of an animated GIF.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * `{% clip src="/videos/demo.mp4" thumbnail="/images/demo-thumb.jpg" title="..." /%}`.
 *
 * A GIF plays without a way to pause it, which fails WCAG 2.2.2. A clip shows
 * its `thumbnail` and plays or pauses when clicked.
 *
 * - It is called `clip`, not `video`, to keep `video` free for a tag for long
 *   videos with sound and player controls.
 * - It has `src`, not `path`, because the browser loads the file, as with an
 *   image: it isn't a page to go to.
 * - It has `thumbnail`, not `poster`, because authors call it that, and the
 *   `videoEmbed` tag uses the same name.
 */
export const clip: Schema = {
  render: 'Clip',
  inline: false,
  children: [],
  attributes: {
    src: { type: String, required: true },
    thumbnail: { type: String },
    title: { type: String },
    alt: { type: String },
  },
};
