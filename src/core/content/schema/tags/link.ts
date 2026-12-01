/*
 * The Markdoc schema of the `link` tag: a link whose `path` can be a
 * variable.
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
 * `{% link path=$VAR %}Text{% /link %}`. Markdoc doesn't fill in a variable in
 * `[text]($VAR)`, so a link with a variable uses this tag.
 *
 * It works like `[text](url)`: the same `ContentLink` component, the same
 * content, and a content link is checked and written in lowercase. Its
 * attribute is `path`, as on `button`, and becomes `href` here.
 */
export const link: Schema = {
  inline: undefined,
  children: ['strong', 'em', 's', 'code', 'text', 'tag'],
  attributes: {
    path: { type: String, required: true },
    title: { type: String },
  },
  transform(node, config) {
    const { path, ...rest } = node.transformAttributes(config) as Record<string, unknown>;
    const children = node.transformChildren(config);
    return new Markdoc.Tag(
      'ContentLink',
      { ...rest, href: preparedContentLink(path, config) },
      children,
    );
  },
  validate: (node, config) => [
    ...notInsideClickable('link')(node, config),
    ...contentLinkProblems(node, config, 'path'),
  ],
};
