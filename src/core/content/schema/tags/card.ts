import Markdoc from '@markdoc/markdoc';
import type { Schema } from '@markdoc/markdoc';
import { contentLinkProblems, preparedContentLink } from '../link-attributes.js';

/**
 * Card tag — a single card with optional icon, image, link, and badge.
 *
 * Variant is inferred from attributes: `image` → image card, `icon` → icon
 * card, neither → plain. Self-closing (no body) → compact mode.
 * Authors use: {% card title="..." path="..." icon="..." %}Description{% /card %}
 * Must be used inside {% cardGrid %}.
 * A content link in `path` is checked and written in lowercase.
 */
export const card: Schema = {
  render: 'Card',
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
