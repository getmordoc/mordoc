/*
 * The Markdoc schema of the `button` tag: a link that looks like a button.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import Markdoc from '@markdoc/markdoc';
import type { Schema } from '@markdoc/markdoc';
import { notInsideClickable } from '../../content-validator.js';
import { contentLinkProblems, preparedContentLink } from '../link-attributes.js';

/**
 * `{% button path="..." %}Label{% /button %}`, on any page. A link to another
 * site opens in a new tab. A content link in `path` is checked and written in
 * lowercase.
 */
export const button: Schema = {
  inline: undefined,
  children: ['paragraph', 'inline', 'text', 'strong', 'em'],
  attributes: {
    path: { type: String, required: true },
    variant: { type: String, default: 'primary', matches: ['primary', 'secondary'] },
  },
  validate: (node, config) => [
    ...notInsideClickable('button')(node, config),
    ...contentLinkProblems(node, config, 'path'),
  ],
  transform(node, config) {
    const attributes = node.transformAttributes(config);
    const path = preparedContentLink(attributes.path, config);
    return new Markdoc.Tag('Button', { ...attributes, path }, node.transformChildren(config));
  },
};
