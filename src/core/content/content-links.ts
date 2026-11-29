import { join } from 'node:path';
import type { BuildProblem } from '../build-report.js';
import { FOOTER_CONFIG_PATH } from '../config/footer-loader.js';
import { HEADER_CONFIG_PATH } from '../config/header-loader.js';
import { DEFAULT_SIDENAV, NAV_DIR } from '../config/sidenav-loader.js';
import { TOPNAV_CONFIG_PATH } from '../config/topnav-loader.js';
import { TRANSLATIONS_DIR } from '../config/translations-loader.js';
import type { LinkTargets } from '../../types/content.js';
import type { FooterConfig, HeaderLink, SidenavItem } from '../../types/navigation.js';
import type { MordocData, NavigationConfig } from '../../types/pipeline.js';

/** A link that starts with a scheme, such as `https:` or `mailto:`. */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** A prepared link: the link as the built site uses it, or what is wrong with it. */
export type PreparedLink =
  | { link: string; problem?: undefined }
  | { link?: undefined; problem: string };

/** Says whether a path leads to an API page: it is a prefix of an API, or starts with one and a slash. */
function isApiPath(path: string, apiPrefixes: string[]): boolean {
  const lowercasePath = path.toLowerCase();
  return apiPrefixes.some((prefix) => {
    const lowercasePrefix = prefix.toLowerCase();
    return lowercasePath === lowercasePrefix || lowercasePath.startsWith(`${lowercasePrefix}/`);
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

  const queryStart = link.search(/[?#]/);
  const path = queryStart === -1 ? link : link.slice(0, queryStart);
  const queryAndHash = queryStart === -1 ? '' : link.slice(queryStart);
  if (targets.publicFiles.includes(path) || isApiPath(path, targets.apiPrefixes)) return { link };

  const pagePath = (path.length > 1 ? path.replace(/\/+$/, '') : path).toLowerCase();
  if (!targets.pagePaths.includes(pagePath)) {
    return { problem: `The link '${link}' leads to no page.` };
  }
  return { link: `${pagePath}${queryAndHash}` };
}

/** The configuration with links that `prepareContentLinks` prepares. */
export type LinkConfig = Pick<MordocData, 'navigation' | 'headerLinks' | 'footer' | 'translations'>;

/**
 * Prepares one link in a file of the configuration, and gives the link as
 * the built site uses it; a link with a problem stays as written.
 */
type PrepareLink = (link: string, file: string) => string;

/** A `[text](link)` in a footer line, as the footer in the app reads it. */
const FOOTER_LINK = /\[([^\]]+)\]\(([^)]+)\)/g;

/** The zones of the footer, each a list of lines. */
const FOOTER_ZONES = ['start', 'center', 'end'] as const satisfies (keyof FooterConfig)[];

/** Prepares the `path` of each item in a side navigation, also in its children. */
function prepareSidenavLinks(items: SidenavItem[], file: string, prepare: PrepareLink): void {
  for (const item of items) {
    if (item.path !== undefined) item.path = prepare(item.path, file);
    if (item.children) prepareSidenavLinks(item.children, file, prepare);
  }
}

/** Prepares the links in the side navigation, or in the top navigation and its side navigations. */
function prepareNavigationLinks(navigation: NavigationConfig, prepare: PrepareLink): void {
  if (navigation.kind === 'sidenav') {
    prepareSidenavLinks(navigation.sidenav, join(NAV_DIR, DEFAULT_SIDENAV), prepare);
    return;
  }
  for (const item of navigation.topnav) {
    item.path = prepare(item.path, TOPNAV_CONFIG_PATH);
    prepareSidenavLinks(item.sidenav, join(NAV_DIR, item.sidenavSource), prepare);
  }
}

/** Prepares the `path` of each header link. */
function prepareHeaderLinks(headerLinks: HeaderLink[], prepare: PrepareLink): void {
  for (const link of headerLinks) link.path = prepare(link.path, HEADER_CONFIG_PATH);
}

/** Gives a footer line with each of its `[text](link)` prepared. */
function prepareFooterLine(line: string, file: string, prepare: PrepareLink): string {
  return line.replace(
    FOOTER_LINK,
    (_match, text: string, link: string) => `[${text}](${prepare(link, file)})`,
  );
}

/**
 * Changes a footer line as a key in the translations, from `line` to
 * `prepared`, because the translations find a footer line by its text, and
 * prepares the links in the translated line.
 */
function prepareFooterTranslations(
  line: string,
  prepared: string,
  translations: LinkConfig['translations'],
  prepare: PrepareLink,
): void {
  for (const [language, languageTranslations] of Object.entries(translations)) {
    const translated = languageTranslations[line];
    if (translated === undefined) continue;
    delete languageTranslations[line];
    const file = join(TRANSLATIONS_DIR, `${language}.yaml`);
    languageTranslations[prepared] = prepareFooterLine(translated, file, prepare);
  }
}

/** Prepares the links in each footer line, also in its translations. */
function prepareFooterLinks(
  footer: FooterConfig,
  translations: LinkConfig['translations'],
  prepare: PrepareLink,
): void {
  for (const zone of FOOTER_ZONES) {
    const lines = footer[zone];
    if (!lines) continue;
    footer[zone] = lines.map((line) => {
      const prepared = prepareFooterLine(line, FOOTER_CONFIG_PATH, prepare);
      prepareFooterTranslations(line, prepared, translations, prepare);
      return prepared;
    });
  }
}

/**
 * Prepares the links in the navigation, the header, the footer and the
 * footer lines in the translations, in place, with `prepareContentLink`, and
 * gives the problems. A problem names the file and the link, but no line,
 * because the YAML files are read without lines.
 *
 * @param projectRoot - Absolute path to the project's root directory, for the files in the problems.
 */
export function prepareContentLinks(
  config: LinkConfig,
  targets: LinkTargets,
  projectRoot: string,
): BuildProblem[] {
  const problems: BuildProblem[] = [];
  const prepare: PrepareLink = (link, file) => {
    const prepared = prepareContentLink(link, targets);
    if (prepared.problem === undefined) return prepared.link;
    problems.push({ file: join(projectRoot, file), level: 'error', message: prepared.problem });
    return link;
  };

  prepareNavigationLinks(config.navigation, prepare);
  prepareHeaderLinks(config.headerLinks, prepare);
  if (config.footer) prepareFooterLinks(config.footer, config.translations, prepare);
  return problems;
}
