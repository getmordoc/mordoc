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
import { checkDuplicatePaths } from './duplicate-paths.js';
import { findPublicFiles } from './public-files.js';
import path from 'node:path';
import fs from 'node:fs/promises';
export { loadNavTranslations, loadHeaderLinks, loadFooterConfig };
import type { ContentPage, LinkTargets, PageMeta, TransformedPage } from '../types/content.js';
import type { MordocData, NavigationConfig, ShellData } from '../types/pipeline.js';
import type { OperationView } from '../types/api.js';
import { beginStep } from './reporter.js';

/**
 * The subset of `core/openapi/index.ts` the pipeline calls, kept local so the
 * import can stay dynamic.
 */
type ApiModule = typeof import('./openapi/index.js');

/**
 * Loads the API reference module, but only for projects that registered a
 * spec.
 *
 * The existence check is what buys the cost isolation: a project without
 * `config/api.yaml` never imports `core/openapi/`, and so never loads the
 * OpenAPI library behind it. That gets most of the benefit of shipping the
 * feature as a separate package without designing a plugin API against a
 * sample size of one.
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
 * Loads the project's navigation configuration.
 *
 * If `config/navigation/topnav.yaml` exists, every sidenav file it
 * references is loaded and the resolved tree is returned. Otherwise the
 * single `config/navigation/sidenav.yaml` is loaded as a site-wide sidenav.
 *
 * Exported separately from `runPipeline` because the Vite plugin's HMR
 * handler will need to re-resolve navigation independently when any nav
 * file changes — without re-reading site.json or re-transforming content.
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
 * Runs the full Mordoc data pipeline for a project.
 *
 * Stages, in order:
 *   1. Load every config file (site, language, navigation, assets).
 *   2. Discover content files and build the route manifest.
 *   3. For projects with `config/api.yaml`: check the names of the APIs, load
 *      and bundle the specs and give each API page its path.
 *   4. Find the paths that two pages, API pages or files in `public` claim,
 *      before any link is checked; the pages that claim one aren't built.
 *      Then prepare the links in the navigation, the header and the footer.
 *   5. Parse each markdown file into frontmatter + Markdoc AST, and transform
 *      it into a renderable tree with TOC.
 *   6. For projects with `config/api.yaml`: parse the enrichment under
 *      `api/enrichment/`, join it with the specs into `OperationView`s, and
 *      resolve `operation:` entries in the navigation. Steps 3 and 6 are
 *      skipped entirely — module never imported — otherwise.
 *   7. Print the problems in the pages and the enrichment files as one
 *      list, and stop when `failOnContentErrors` is set and one of them is
 *      an error. When a stage throws, its error is added to the list and
 *      the run stops after the list.
 *
 * Returns a single, JSON-serializable `MordocData`. This is the canonical
 * hand-off shape consumed by both the Vite plugin (in dev) and the SSG
 * build (in prod). The pipeline itself knows nothing about either —
 * keeping it framework-agnostic means new consumers (a CI checker, a
 * different bundler) can be added without touching this code.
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

  // Runs after navigation and content are both in hand, because it resolves
  // `operation:` references into routes and warns about operations the nav
  // leaves out. `navigation` is mutated in place by that pass;
  // `loadNavigation` itself is untouched and keeps its independent-HMR
  // contract.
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
    // optional file — absent is the normal case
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
 * Re-runs the parse + transform stages for a single content entry.
 *
 * This is the per-file granular update primitive the Vite plugin's
 * `handleHotUpdate` will call when one markdown file changes — it returns
 * a fresh `TransformedPage` for that entry alone, without touching any
 * other page or any config.
 *
 * The wrapping `ContentMap` is synthetic; `parseContent` only iterates
 * `entries`, so a one-element list is sufficient.
 *
 * @param variables - Current variables map from `MordocData.variables`.
 *   Must match what was used in the last full pipeline run so that
 *   `{{ $VAR }}` expressions resolve consistently during HMR.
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
    // parseContent + transformContent both produce one output per input
    // entry, so this branch should be unreachable. Guarded so a future
    // refactor can't silently return undefined.
    throw new Error(`reparsePage produced no result for ${entry.filePath}`);
  }
  return transformed;
}

/**
 * Builds the route index: every authored page followed by every generated
 * operation page.
 *
 * The two flavors share one list because they share one route table and one
 * per-route lazy-module channel — `kind` is the only thing the shell needs
 * to pick the right component. Sorted by route so the emitted virtual module
 * is stable across builds regardless of discovery order.
 *
 * Exported because the Vite plugin builds the same index for
 * `virtual:mordoc/pages-index` and must not drift from what the SSG renders.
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

/** Projects `MordocData` to `ShellData`. Used by `ssg-runner.ts` to build
 * the data passed into `entry-server.tsx`'s `render()`.
 */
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
 * Replaces one page in an in-memory `MordocData` after `reparsePage`.
 * Matches by `routePath`, which is always unique: `prepareContentFiles` makes
 * no page of files with the same path.
 * Using filePath would be ambiguous once synthetic fallback entries share the
 * same filePath as the real default-language entry.
 */
export function replaceTransformedPage(data: MordocData, page: TransformedPage): void {
  const idx = data.pages.findIndex((p) => p.entry.routePath === page.entry.routePath);
  if (idx === -1) {
    throw new Error(`replaceTransformedPage: no page for route "${page.entry.routePath}"`);
  }
  data.pages[idx] = page;
  data.pages.sort((a, b) => a.entry.routePath.localeCompare(b.entry.routePath));
}
