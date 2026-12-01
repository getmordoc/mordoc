/*
 * The Markdoc schema of a Markdown link, `[text](url)`.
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
 * A Markdown link becomes the `ContentLink` component, which opens a page of
 * the site without loading it again, and another site in a new tab. Markdoc's
 * own link would load every page again.
 *
 * `children` is the same as Markdoc's own `link`: a tag such as
 * `{% image /%}` may sit inside a link, and a Markdown image in a link is a
 * warning, as in Markdoc.
 *
 * A content link is checked and written in lowercase, such as `/Guide` as
 * `/guide`; see `prepareContentLink`.
 */
export const link: Schema = {
  children: ['strong', 'em', 's', 'code', 'text', 'tag'],
  attributes: {
    href: { type: String, required: true },
    title: { type: String },
  },
  validate: (node, config) => [
    ...notInsideClickable('link')(node, config),
    ...contentLinkProblems(node, config, 'href'),
  ],
  transform(node, config) {
    const attributes = node.transformAttributes(config);
    const href = preparedContentLink(attributes.href, config);
    return new Markdoc.Tag('ContentLink', { ...attributes, href }, node.transformChildren(config));
  },
};
