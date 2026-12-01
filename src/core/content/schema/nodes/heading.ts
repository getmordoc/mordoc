/*
 * The Markdoc schema of a heading: every heading gets an `id`, the same one
 * the table of contents links to.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import Markdoc from '@markdoc/markdoc';
import type { RenderableTreeNode, Schema } from '@markdoc/markdoc';
import type { Slugger } from '../../slug.js';

/**
 * The text of a heading, for its id.
 *
 * It uses `Markdoc.Tag.isTag`: `@markdoc/markdoc` is CommonJS, so a named
 * `Tag` import fails in Node, although its types have one.
 */
function extractText(children: RenderableTreeNode[]): string {
  let text = '';
  for (const child of children) {
    if (typeof child === 'string') text += child;
    else if (Markdoc.Tag.isTag(child)) text += extractText(child.children);
  }
  return text;
}

/**
 * Every heading gets an `id`: the author's own, written as `{% #my-id %}`, or
 * else one from the page's slugger in `config.variables.slugger`, unique on
 * the page. The table of contents reads the ids from the rendered headings.
 */
export const heading: Schema = {
  children: ['inline'],
  attributes: {
    id: { type: String },
    level: { type: Number, required: true, default: 1 },
  },
  transform(node, config) {
    const attributes = node.transformAttributes(config);
    const children = node.transformChildren(config);

    const slugger = (config.variables as { slugger?: Slugger } | undefined)?.slugger;
    const explicitId =
      typeof attributes.id === 'string' && attributes.id !== '' ? attributes.id : undefined;

    const text = extractText(children);
    const id = explicitId ?? (slugger ? slugger(text) : text);

    const { level, id: _ignored, ...rest } = attributes as Record<string, unknown>;
    void _ignored;
    return new Markdoc.Tag('Heading', { ...rest, id, level }, children);
  },
};
