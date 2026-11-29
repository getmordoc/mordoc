import type { Config, Node, ValidationError } from '@markdoc/markdoc';
import { prepareContentLink } from '../content-links.js';
import type { LinkTargets } from '../../../types/content.js';

/**
 * The link targets that `transformContent` puts in the config's variables.
 * The texts for the API reference don't get them yet, so their links stay
 * as written; the API ticket passes them too, and this exception goes.
 */
function linkTargets(config: Config): LinkTargets | undefined {
  return config.variables?.linkTargets as LinkTargets | undefined;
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
  const targets = linkTargets(config);
  const link = node.transformAttributes(config)[attribute];
  if (!targets || typeof link !== 'string') return [];
  const { problem } = prepareContentLink(link, targets);
  return problem ? [{ id: 'content-link', level: 'error', message: problem }] : [];
}

/** The link as the built site uses it, for a schema's `transform`; a link with a problem stays as written. */
export function preparedContentLink(link: unknown, config: Config): unknown {
  const targets = linkTargets(config);
  if (!targets || typeof link !== 'string') return link;
  return prepareContentLink(link, targets).link ?? link;
}
