import type { Config, Node, ValidationError } from '@markdoc/markdoc';
import { prepareContentLink } from '../content-links.js';
import type { LinkTargets } from '../../../types/content.js';

/**
 * The link targets in the config's variables, which every Markdoc text gets:
 * the pages from `transformContent`, and the texts for the API reference
 * from the API stages.
 */
function linkTargets(config: Config): LinkTargets {
  return config.variables?.linkTargets as LinkTargets;
}

/**
 * The problem with the link in a node's attribute, for its schema's
 * `validate`; Markdoc adds the file and the line. A variable in the link is
 * filled in first.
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
