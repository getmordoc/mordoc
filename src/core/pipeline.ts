/*
 * Runs Mordoc's pipeline: reads a site's settings, content and API specs, and
 * gives the data the build and the dev server use.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { loadSiteConfig, loadFonts } from './config/site-loader.js';
import { loadLanguageConfig } from './config/language-loader.js';
import { loadTopnavConfig } from './config/topnav-loader.js';
import { loadSidenavConfig } from './config/sidenav-loader.js';
import { loadAssets } from './config/assets-loader.js';
import { loadVariables } from './config/variables-loader.js';
import { prepareContentPages } from './content/loader.js';
import { loadNavTranslations } from './config/translations-loader.js';
import { loadHeaderLinks } from './config/header-loader.js';
import { loadFooterConfig } from './config/footer-loader.js';
import { parseContent } from './content/parse.js';
import { transformContent } from './content/transform.js';
import { ContentValidator } from './content/content-validator.js';
import { BuildReport, ValidationFailedError } from './build-report.js';
import { prepareContentLinks } from './content/content-links.js';
import { checkDuplicatePaths } from './page-paths.js';
import { findPublicFiles } from './public-files.js';
import path from 'node:path';
import fs from 'node:fs/promises';
export { loadNavTranslations, loadHeaderLinks, loadFooterConfig };
import type { ContentPage, LinkTargets, PageMeta, TransformedPage } from '../types/content.js';
import type { MordocData, NavigationConfig, ShellData } from '../types/pipeline.js';
import type { OperationView } from '../types/api.js';
import { beginStep } from './reporter.js';

/** The API module, as a type, so its import can stay dynamic. */
type ApiModule = typeof import('./openapi/index.js');

/**
 * Loads the API module, only for a site with `config/api.yaml`. A site
 * without it never loads the module, or the OpenAPI library it uses.
 */
async function loadApiModule(projectRoot: string): Promise<ApiModule | null> {
  try {
    await fs.access(path.join(projectRoot, 'config', 'api.yaml'));
  } catch {
    return null;
  }
  return import('./openapi/index.js');
}

/**
 * The navigation: topnav.yaml with its side navigations, or else sidenav.yaml.
 * The Vite plugin also calls it on its own, when a navigation file changes.
 */
export async function loadNavigation(projectRoot: string): Promise<NavigationConfig> {
  const topnav = await loadTopnavConfig(projectRoot);
  if (topnav) {
    return { kind: 'topnav', topnav };
  }
  const sidenav = await loadSidenavConfig(projectRoot);
  return { kind: 'sidenav', sidenav };
}

/**
 * Runs the pipeline and gives the site's `MordocData`, for the Vite plugin
 * and the build. In this order:
 *
 *   1. Read the settings: site, languages, navigation, assets and fonts.
 *   2. Prepare the content pages.
 *   3. With `config/api.yaml`: check the APIs, load and bundle the specs, and
 *      give each API page its path.
 *   4. Find the paths that two pages or files claim, before any link is
 *      checked; the pages that claim one aren't built. Then prepare the
 *      links in the navigation, the header and the footer.
 *   5. Parse and transform each page.
 *   6. With `config/api.yaml`: read the enrichment files, make the API pages,
 *      and fill in the `operation` items of the navigation.
 *   7. Print the problems as one list, and stop when `failOnContentErrors` is
 *      set and one of them is an error. When a stage throws, its error is
 *      added to the list, and the run stops after the list.
 *
 * @param projectRoot - Absolute path to the user's project root.
 * @param options.failOnContentErrors - Stop with a `ValidationFailedError`
 *   when content validation finds an error. `mordoc build` sets it; the dev
 *   server does not, so a mistake while writing is reported but the server
 *   keeps running.
 */
export async function runPipeline(
  projectRoot: string,
  options: { verbose?: boolean; failOnContentErrors?: boolean } = {},
): Promise<MordocData> {
  const verbose = options.verbose ?? false;
  const overallStep = beginStep('reading the project');
  // A new, empty report for this run.
  const report = new BuildReport(projectRoot, verbose);
  let data: MordocData;
  try {
    data = await runStages(projectRoot, verbose, report);
  } catch (error) {
    // The run can't go on, also in the preview: there is no data to show.
    report.addLegacyError(error);
    throw new ValidationFailedError(report.errorCount);
  } finally {
    report.print();
  }
  if (options.failOnContentErrors) report.stopOnErrors();

  const opsSummary = data.operations.length > 0 ? `, ${data.operations.length} operation(s)` : '';
  overallStep.done(`ready · ${data.pages.length} page(s)${opsSummary}`);
  return data;
}

/** Runs the stages of `runPipeline`, which prints the report afterwards. */
async function runStages(
  projectRoot: string,
  verbose: boolean,
  report: BuildReport,
): Promise<MordocData> {
  const configStep = beginStep('config & content loaded', { indent: '  ' });
  const site = await loadSiteConfig(projectRoot);
  const language = await loadLanguageConfig(projectRoot, site.defaultLanguage);
  const navigation = await loadNavigation(projectRoot);
  const assets = await loadAssets(projectRoot);
  const fonts = await loadFonts(projectRoot, site);

  const preparedContent = await prepareContentPages(
    projectRoot,
    site.defaultLanguage,
    language?.languages ?? null,
    report,
  );

  // The API pages are prepared right after the content pages, so every path
  // is known before a link is checked.
  const api = await loadApiModule(projectRoot);
  const registry = api ? await api.loadApiRegistry(projectRoot) : null;
  const preparedApis =
    api && registry
      ? await api.prepareApiPages({
          projectRoot,
          registry,
          defaultLanguage: site.defaultLanguage,
          languages: preparedContent.languages,
        })
      : null;

  // Every path is known now, so two things with the same path are found
  // before any link is checked; the pages that claim one aren't built.
  const publicFiles = await findPublicFiles(projectRoot);
  const checked = checkDuplicatePaths(
    preparedContent.entries,
    preparedApis?.apiPages ?? [],
    publicFiles,
    report,
  );
  const contentMap = { ...preparedContent, entries: checked.contentPages };
  const apis = preparedApis ? { ...preparedApis, apiPages: checked.apiPages } : null;

  const translations = await loadNavTranslations(
    projectRoot,
    language?.languages ?? [site.defaultLanguage],
    site.defaultLanguage,
  );
  const headerLinks = await loadHeaderLinks(projectRoot);
  const footer = await loadFooterConfig(projectRoot);

  const linkTargets: LinkTargets = {
    pagePaths: [
      ...contentMap.entries.map((entry) => entry.routePath),
      ...checked.apiPages.map((page) => page.routePath),
    ],
    publicFiles,
  };
  const linkConfig = { navigation, headerLinks, footer, translations };
  for (const problem of prepareContentLinks(linkConfig, linkTargets, projectRoot)) {
    report.add(problem);
  }

  const variables = await loadVariables(projectRoot);
  const parsedContent = await parseContent(contentMap);
  const validator = new ContentValidator(report);
  const transformedContent = transformContent(parsedContent, variables, linkTargets, validator);
  configStep.done('config & content loaded');

  // After the navigation and the pages, because it fills in the paths of the
  // `operation` items, in place, and warns about operations the navigation
  // leaves out.
  const apiResult =
    api && apis
      ? await api.runApiStages({
          projectRoot,
          prepared: apis,
          navigation,
          variables,
          linkTargets,
          defaultLanguage: site.defaultLanguage,
          languages: contentMap.languages,
          verbose,
          validator,
        })
      : { operations: [] as OperationView[], warningCount: 0 };
  const { operations, warningCount: apiWarnings } = apiResult;

  let customHead: string | null = null;
  try {
    const raw = await fs.readFile(path.join(projectRoot, 'config', 'custom-head.html'), 'utf-8');
    customHead = raw.trim() || null;
  } catch {
    // The file is optional.
  }

  return {
    site,
    language,
    navigation,
    assets,
    fonts,
    pages: transformedContent,
    operations,
    translations,
    headerLinks,
    footer,
    variables,
    linkTargets,
    customHead,
    apiWarnings,
  };
}

/**
 * Parses and transforms one page again, for the Vite plugin when a content
 * file changes, without touching the other pages or the settings.
 *
 * @param variables - `MordocData.variables`, so the variables are the same as
 *   in the last full run.
 * @param linkTargets - `MordocData.linkTargets`, so the page's links are
 *   checked against the pages of the last full run.
 * @param report - Collects the problems of the page; the caller prints it.
 */
export async function reparsePage(
  entry: ContentPage,
  variables: Record<string, unknown>,
  linkTargets: LinkTargets,
  report: BuildReport,
): Promise<TransformedPage> {
  const parsed = await parseContent({
    entries: [entry],
    languages: [entry.language],
  });
  const validator = new ContentValidator(report);
  const [transformed] = transformContent(parsed, variables, linkTargets, validator);
  if (!transformed) {
    // Both give one page for each page they get, so this can't happen.
    throw new Error(`reparsePage produced no result for ${entry.filePath}`);
  }
  return transformed;
}

/**
 * Every page, the content pages and the API pages, sorted by path, so every
 * build gives the same list. The build and the Vite plugin, for
 * `virtual:mordoc/pages-index`, both use it.
 */
export function buildPagesIndex(data: MordocData): PageMeta[] {
  const pages: PageMeta[] = data.pages.map((p) => {
    const meta: PageMeta = {
      routePath: p.entry.routePath,
      language: p.entry.language,
      kind: 'page',
    };
    if (p.frontmatter.layout === 'landing') meta.layout = 'landing';
    if (p.entry.isFallback) meta.isFallback = true;
    return meta;
  });

  const operations: PageMeta[] = data.operations.map((view) => {
    const meta: PageMeta = {
      routePath: view.routePath,
      language: view.language,
      kind: 'operation',
    };
    if (view.isFallback) meta.isFallback = true;
    return meta;
  });

  return [...pages, ...operations].sort((a, b) => a.routePath.localeCompare(b.routePath));
}

/** The `ShellData` of `MordocData`, for `render()` in `entry-server.tsx`. */
export function toShellData(data: MordocData): ShellData {
  return {
    site: data.site,
    language: data.language,
    navigation: data.navigation,
    assets: data.assets,
    pagesIndex: buildPagesIndex(data),
    translations: data.translations,
    headerLinks: data.headerLinks,
    footer: data.footer,
  };
}

/**
 * Replaces one page in `MordocData` after `reparsePage`. It finds the page by
 * its `routePath`, which is unique, because `checkDuplicatePaths` builds no
 * page with a duplicate path. The file path isn't unique: a fallback page has
 * the file of its default-language page.
 */
export function replaceTransformedPage(data: MordocData, page: TransformedPage): void {
  const idx = data.pages.findIndex((p) => p.entry.routePath === page.entry.routePath);
  if (idx === -1) {
    throw new Error(`replaceTransformedPage: no page for route "${page.entry.routePath}"`);
  }
  data.pages[idx] = page;
  data.pages.sort((a, b) => a.entry.routePath.localeCompare(b.entry.routePath));
}
