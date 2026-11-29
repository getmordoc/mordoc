import type { LinkTargets } from '../../types/content.js';

/** A link that starts with a scheme, such as `https:` or `mailto:`. */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** A prepared link: the link as the built site uses it, or what is wrong with it. */
export type PreparedLink =
  | { link: string; problem?: undefined }
  | { link?: undefined; problem: string };

/** Says whether a path leads to an API page: it is a prefix of an API, or starts with one and a slash. */
function isApiPath(path: string, apiPrefixes: string[]): boolean {
  const lower = path.toLowerCase();
  return apiPrefixes.some((prefix) => {
    const start = prefix.toLowerCase();
    return lower === start || lower.startsWith(`${start}/`);
  });
}

/**
 * Prepares one link that an author wrote, and gives it as the built site
 * uses it, or what is wrong with it. In this order:
 *
 * 1. A link to a heading (`#top`), another website (`//cdn.example.com`,
 *    `https://example.com`) or with another scheme (`mailto:`) stays as
 *    written.
 * 2. Any other link must start with a slash.
 * 3. A link to a file in `public`, or to an API page, stays as written.
 * 4. Any other link is a content link: its path loses a slash at the end
 *    and becomes lowercase, and must be the path of a page. The part from
 *    `?` or `#` stays as written: `/Guide#Setup` becomes `/guide#Setup`.
 */
export function prepareContentLink(link: string, targets: LinkTargets): PreparedLink {
  if (link.startsWith('#') || link.startsWith('//') || SCHEME.test(link)) return { link };
  if (!link.startsWith('/')) {
    return {
      problem: `The link '${link}' must start with a slash, such as '/guide', or with 'https://' when it leads to another website.`,
    };
  }

  const end = link.search(/[?#]/);
  const path = end === -1 ? link : link.slice(0, end);
  const rest = end === -1 ? '' : link.slice(end);
  if (targets.publicFiles.includes(path) || isApiPath(path, targets.apiPrefixes)) return { link };

  const pagePath = (path.length > 1 ? path.replace(/\/+$/, '') : path).toLowerCase();
  if (!targets.pagePaths.includes(pagePath)) {
    return { problem: `The link '${link}' leads to no page.` };
  }
  return { link: `${pagePath}${rest}` };
}
