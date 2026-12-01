/*
 * The Markdoc schema of a code block: shown as a code block, or as a diagram
 * for a `*-diagram` language.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import Markdoc from '@markdoc/markdoc';
import type { Config, Node, Schema } from '@markdoc/markdoc';
import { buildScene } from '../../diagrams/build-scene.js';

/**
 * The text a code block shows.
 *
 * Markdoc processes the variables and tags in a code block into its children
 * while parsing. Those produce text, which is joined back into one string for
 * highlighting and copying. Without processed text, or when `process` is
 * false, the code block shows its `content` as written.
 */
function codeBlockContent(node: Node, config: Config, process: boolean): string {
  const raw = typeof node.attributes.content === 'string' ? node.attributes.content : '';
  const hasProcessedText = process && node.children.length > 0;
  if (!hasProcessedText) return raw;

  const parts = node.transformChildren(config);
  // A component, such as a callout, cannot be shown inside a code block yet.
  if (parts.some((part) => Markdoc.Tag.isTag(part))) return raw;

  return parts.map((part) => (part === null || part === undefined ? '' : String(part))).join('');
}

/**
 * A code block becomes a `CodeBlock`. A code block whose language ends in
 * `-diagram`, such as `sequence-diagram`, becomes a `Diagram`: the build lays
 * it out as a `Scene`, so the code that does that stays out of the browser's
 * bundle. An invalid diagram stops the build.
 *
 * Like Markdoc's own `fence`, a code block fills in its variables and tags,
 * unless the author writes ```` ```lang {% process=false %} ````.
 *
 * `process` isn't shown on the page, but stays renderable, so
 * `transformAttributes` gives it with its default.
 */
export const fence: Schema = {
  render: 'CodeBlock',
  attributes: {
    language: { type: String },
    content: { type: String, render: true },
    process: { type: Boolean, default: true },
  },
  transform(node, config) {
    const attributes = node.transformAttributes(config);
    const language = typeof attributes.language === 'string' ? attributes.language : '';
    const content = codeBlockContent(node, config, attributes.process !== false);

    if (language.endsWith('-diagram')) {
      const scene = buildScene(language, content);
      return new Markdoc.Tag('Diagram', { scene }, []);
    }

    return new Markdoc.Tag('CodeBlock', { language, content }, []);
  },
};
