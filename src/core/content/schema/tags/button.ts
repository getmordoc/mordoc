import Markdoc from '@markdoc/markdoc';
import type { Schema } from '@markdoc/markdoc';
import { notInsideClickable } from '../../content-validator.js';
import { contentLinkProblems, preparedContentLink } from '../link-attributes.js';

/**
 * Button tag — styled CTA link, usable in landing pages and content pages.
 *
 * Internal paths use React Router Link; external URLs open in a new tab.
 * Authors use: {% button path="..." %}Label{% /button %}
 * A content link in `path` is checked and written in lowercase.
 */
export const button: Schema = {
  render: 'Button',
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
