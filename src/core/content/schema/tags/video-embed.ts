/*
 * The Markdoc schema of the `videoEmbed` tag: a video on YouTube, Vimeo, Loom
 * or another site.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * `{% videoEmbed src="https://youtu.be/dQw4w9WgXcQ" title="..." /%}`.
 *
 * - `src` is the video's page as the author copies it from the browser.
 *   `providers.ts` turns it into the provider's player; for a site it doesn't
 *   know, the page shows a card that links to the video.
 * - `thumbnail` is only for that card: YouTube, Vimeo and Loom show their own.
 * - `aspectRatio`, such as `"4 / 3"`, replaces the default 16:9, mostly for
 *   Loom, whose videos have the shape of the recorded screen.
 */
export const videoEmbed: Schema = {
  render: 'VideoEmbed',
  inline: false,
  children: [],
  attributes: {
    src: { type: String, required: true },
    thumbnail: { type: String },
    title: { type: String },
    alt: { type: String },
    aspectRatio: { type: String },
  },
};
