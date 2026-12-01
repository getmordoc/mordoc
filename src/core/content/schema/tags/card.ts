/*
 * The Markdoc schema of the `card` tag: a card in a card grid.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import Markdoc from '@markdoc/markdoc';
import type { Schema } from '@markdoc/markdoc';
import { contentLinkProblems, preparedContentLink } from '../link-attributes.js';

/**
 * `{% card title="..." path="..." icon="..." %}Description{% /card %}`, inside
 * a `cardGrid`. With `image` it shows an image, with `icon` an icon, and
 * without a description it is compact. A content link in `path` is checked
 * and written in lowercase.
 */
export const card: Schema = {
  inline: false,
  children: ['paragraph', 'inline', 'list'],
  attributes: {
    title: { type: String, required: true },
    path: { type: String },
    icon: { type: String },
    image: { type: String },
    tag: { type: String },
  },
  validate: (node, config) => contentLinkProblems(node, config, 'path'),
  transform(node, config) {
    const attributes = node.transformAttributes(config);
    const path = preparedContentLink(attributes.path, config);
    return new Markdoc.Tag('Card', { ...attributes, path }, node.transformChildren(config));
  },
};
