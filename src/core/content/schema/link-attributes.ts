/*
 * Checks and prepares the content link in an attribute of a Markdoc tag or
 * node, such as `path` or `href`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Config, Node, ValidationError } from '@markdoc/markdoc';
import { prepareContentLink } from '../content-links.js';
import type { LinkTargets } from '../../../types/content.js';

/**
 * What a content link can lead to. Every Markdoc text gets it in its
 * variables: the pages from `transformContent`, and the API texts from the
 * API stages.
 */
function linkTargets(config: Config): LinkTargets {
  return config.variables?.linkTargets as LinkTargets;
}

/**
 * The problem with the link in an attribute, for a schema's `validate`;
 * Markdoc adds the file and the line. A variable in the link is filled in
 * first.
 */
export function contentLinkProblems(
  node: Node,
  config: Config,
  attribute: string,
): ValidationError[] {
  const link = node.transformAttributes(config)[attribute];
  if (typeof link !== 'string') return [];
  const { problem } = prepareContentLink(link, linkTargets(config));
  return problem ? [{ id: 'content-link', level: 'error', message: problem }] : [];
}

/** The link as the built site uses it, for a schema's `transform`; a link with a problem stays as written. */
export function preparedContentLink(link: unknown, config: Config): unknown {
  if (typeof link !== 'string') return link;
  return prepareContentLink(link, linkTargets(config)).link ?? link;
}
