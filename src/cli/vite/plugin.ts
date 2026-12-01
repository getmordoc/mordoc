/*
 * Mordoc's Vite plugin: gives the site's data to the app as virtual modules,
 * and in the dev server updates it when a file changes.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import { loadAssets } from '../../core/config/assets-loader.js';
import type { ResolvedAssets } from '../../types/assets.js';
import type { ResolvedFont, ResolvedFonts } from '../../types/fonts.js';
import { loadSiteConfig, loadFonts, fontFormat } from '../../core/config/site-loader.js';
import {
  buildPagesIndex,
  loadNavigation,
  loadNavTranslations,
  loadHeaderLinks,
  loadFooterConfig,
  replaceTransformedPage,
  reparsePage,
  runPipeline,
} from '../../core/pipeline.js';
import type { MordocData } from '../../types/pipeline.js';
import type { PageData, TransformedPage } from '../../types/content.js';
import { beginStep } from '../../core/reporter.js';
import { BuildReport, describeError } from '../../core/build-report.js';
import { prepareContentLinks } from '../../core/content/content-links.js';

/**
 * The virtual modules the app loads at the start: the settings, the list of
 * pages and the loaders of the pages, but no page content. A page's content
 * is in `virtual:mordoc/page/<routePath>`, loaded when the reader opens it.
 */
export const EAGER_VIRTUAL_IDS = [
  'virtual:mordoc/site',
  'virtual:mordoc/language',
  'virtual:mordoc/navigation',
  'virtual:mordoc/assets',
  'virtual:mordoc/pages-index',
  'virtual:mordoc/page-loaders',
  'virtual:mordoc/translations',
  'virtual:mordoc/header-links',
  'virtual:mordoc/footer',
];

/**
 * The start of a page module's id, followed by the page's path:
 * `virtual:mordoc/page/flight-manual/safety`, and `virtual:mordoc/page/` for
 * the home page.
 */
export const PAGE_MODULE_PREFIX = 'virtual:mordoc/page';

/** The null byte that starts a virtual module's id in Vite and Rollup. */
const RESOLVED_PREFIX = '\0';

/** The site's optional config/styles/theme.css. */
const THEME_CSS_ID = 'virtual:mordoc/theme';
/** The id without config/styles/theme.css, which loads as empty. */
const RESOLVED_THEME_CSS_EMPTY = '\0virtual:mordoc/theme';

/**
 * The start of the id of a component's style file, followed by its `name` in
 * {@link COMPONENT_THEME_FILES}, such as `virtual:mordoc/theme/sidenav`.
 */
const COMPONENT_THEME_PREFIX = 'virtual:mordoc/theme/';

/**
 * The style files of components: a site can put `config/styles/<filename>`
 * in its project to change one component's `:root` variables, next to the one
 * theme.css for the whole site. Only components with their own `:root`
 * variables are listed; Footer and LandingPage, for example, have none.
 */
const COMPONENT_THEME_FILES: readonly { name: string; filename: string }[] = [
  { name: 'app', filename: 'app.css' },
  { name: 'sidenav', filename: 'sidenav.css' },
  { name: 'header', filename: 'header.css' },
  { name: 'header-links', filename: 'header-links.css' },
  { name: 'topnav', filename: 'topnav.css' },
  { name: 'language-picker', filename: 'language-picker.css' },
  { name: 'theme-toggle', filename: 'theme-toggle.css' },
  { name: 'search-bar', filename: 'search-bar.css' },
  { name: 'search-modal', filename: 'search-modal.css' },
  { name: 'content', filename: 'content.css' },
  { name: 'article-page', filename: 'article-page.css' },
  { name: 'not-found', filename: 'not-found.css' },
  { name: 'route-error', filename: 'route-error.css' },
  { name: 'skeleton', filename: 'skeleton.css' },
  { name: 'toc', filename: 'toc.css' },
  { name: 'hero', filename: 'hero.css' },
  { name: 'section', filename: 'section.css' },
  { name: 'diagram', filename: 'diagram.css' },
  { name: 'image', filename: 'image.css' },
  { name: 'clip', filename: 'clip.css' },
  { name: 'video-embed', filename: 'video-embed.css' },
  { name: 'code-block', filename: 'code-block.css' },
  { name: 'callout', filename: 'callout.css' },
  { name: 'card', filename: 'card.css' },
  { name: 'button', filename: 'button.css' },
  { name: 'accordion', filename: 'accordion.css' },
  { name: 'operation', filename: 'operation.css' },
  { name: 'endpoint', filename: 'endpoint.css' },
  { name: 'field-tree', filename: 'field-tree.css' },
  { name: 'example-panel', filename: 'example-panel.css' },
];

/**
 * The CSS of the site's own fonts, `@font-face` and `--font-sans` and
 * `--font-mono`, made from `MordocData.fonts`, with no file behind it. Its
 * ".css" makes Vite treat it as a style sheet.
 */
const FONT_FACE_CSS_ID = 'virtual:mordoc/font-face.css';

/** The favicon and logos as `/_assets/<file>` URLs, which the dev server serves. */
function rewriteAssetsForDev(assets: ResolvedAssets): ResolvedAssets {
  const toUrl = (p: string | null) => (p ? `/_assets/${path.basename(p)}` : null);
  return {
    favicon: toUrl(assets.favicon),
    logo: toUrl(assets.logo),
    logoDark: toUrl(assets.logoDark),
  };
}

/** The same as {@link rewriteAssetsForDev}, for one font. */
function rewriteFontForDev(font: ResolvedFont | null): ResolvedFont | null {
  if (!font) return null;
  const toUrl = (p: string | null) => (p ? `/_assets/${path.basename(p)}` : null);
  return { family: font.family, regular: toUrl(font.regular), italic: toUrl(font.italic) };
}

/** {@link rewriteFontForDev} for both fonts. */
function rewriteFontsForDev(fonts: ResolvedFonts): ResolvedFonts {
  return { body: rewriteFontForDev(fonts.body), code: rewriteFontForDev(fonts.code) };
}

/** True for the id of a page module. */
function isPageModuleId(id: string): boolean {
  return id.startsWith(`${PAGE_MODULE_PREFIX}/`);
}

/** The page path in a page module's id. */
function routePathFromPageModuleId(id: string): string {
  return id.slice(PAGE_MODULE_PREFIX.length);
}

/**
 * Every page path, of content pages and API pages, for both `pages-index` and
 * `page-loaders`: `routes.tsx` throws when they differ.
 */
function allRoutePaths(data: MordocData): string[] {
  return buildPagesIndex(data).map((meta) => meta.routePath);
}

/** What `virtual:mordoc/page/<routePath>` gives for a content page. */
function toPageData(page: TransformedPage): PageData {
  return {
    renderable: page.renderable,
    frontmatter: page.frontmatter,
    toc: page.toc,
  };
}

/**
 * The code of `virtual:mordoc/page-loaders`: an `import()` with a fixed text
 * for each page, so Vite can split each page into its own chunk and preload
 * it. `JSON.stringify` writes the keys and ids, with any escaping they need.
 *
 *   export default {
 *     "/": () => import("virtual:mordoc/page/"),
 *     "/flight-manual": () => import("virtual:mordoc/page/flight-manual"),
 *     ...
 *   };
 */
function generatePageLoadersSource(data: MordocData): string {
  const routePaths = allRoutePaths(data);
  if (routePaths.length === 0) {
    return 'export default {};';
  }
  const entries = routePaths.map((routePath) => {
    const key = JSON.stringify(routePath);
    const specifier = JSON.stringify(`${PAGE_MODULE_PREFIX}${routePath}`);
    return `  ${key}: () => import(${specifier})`;
  });
  return `export default {\n${entries.join(',\n')}\n};`;
}

/**
 * The code of a virtual module the app loads at the start, or null for an id
 * that isn't Mordoc's. It needs no Vite, so it can be called without a dev
 * server. Most modules are `export default` with JSON, which is also valid
 * JS; a page module comes from {@link generatePageModule}.
 */
export function generateVirtualModule(id: string, data: MordocData): string | null {
  switch (id) {
    case 'virtual:mordoc/site':
      return `export default ${JSON.stringify(data.site)};`;
    case 'virtual:mordoc/language':
      return `export default ${JSON.stringify(data.language)};`;
    case 'virtual:mordoc/navigation':
      return `export default ${JSON.stringify(data.navigation)};`;
    case 'virtual:mordoc/assets':
      return `export default ${JSON.stringify(data.assets)};`;
    case 'virtual:mordoc/pages-index':
      return `export default ${JSON.stringify(buildPagesIndex(data))};`;
    case 'virtual:mordoc/page-loaders':
      return generatePageLoadersSource(data);
    case 'virtual:mordoc/translations':
      return `export default ${JSON.stringify(data.translations)};`;
    case 'virtual:mordoc/header-links':
      return `export default ${JSON.stringify(data.headerLinks)};`;
    case 'virtual:mordoc/footer':
      return `export default ${JSON.stringify(data.footer)};`;
    default:
      return null;
  }
}

/**
 * The value escaped for a CSS text in single quotes. site.json's check keeps
 * quotes out of `family`, but a file name in `regular` or `italic` can have
 * any character.
 */
function escapeCssString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/** The CSS variable of each role, and the fonts to use after the site's own. */
const FONT_SLOT_CSS: Record<keyof ResolvedFonts, { cssVar: string; fallback: string }> = {
  body: {
    cssVar: '--font-sans',
    fallback: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  code: {
    cssVar: '--font-mono',
    fallback: "ui-monospace, 'Cascadia Code', 'Fira Code', 'Consolas', monospace",
  },
};

/** The `@font-face` and `:root` CSS of one font; empty without a font or a file. */
function generateFontFaceBlock(font: ResolvedFont | null, slot: keyof ResolvedFonts): string {
  if (!font) return '';

  const family = escapeCssString(font.family);
  const faces: string[] = [];
  if (font.regular) {
    const src = escapeCssString(font.regular);
    faces.push(
      `@font-face {\n  font-family: '${family}';\n  src: url('${src}') format('${fontFormat(font.regular)}');\n  font-weight: 100 900;\n  font-style: normal;\n  font-display: swap;\n}`,
    );
  }
  if (font.italic) {
    const src = escapeCssString(font.italic);
    faces.push(
      `@font-face {\n  font-family: '${family}';\n  src: url('${src}') format('${fontFormat(font.italic)}');\n  font-weight: 100 900;\n  font-style: italic;\n  font-display: swap;\n}`,
    );
  }
  if (faces.length === 0) return '';

  const { cssVar, fallback } = FONT_SLOT_CSS[slot];
  faces.push(`:root {\n  ${cssVar}: '${family}', ${fallback};\n}`);
  return faces.join('\n\n');
}

/**
 * The CSS of `virtual:mordoc/font-face.css`, for the site's own fonts. Empty
 * without them, so the default fonts of index.css stay. `main.tsx` imports it
 * after index.css and before `virtual:mordoc/theme`, so the site's theme.css
 * can still change the fonts.
 */
export function generateFontFaceCss(fonts: ResolvedFonts): string {
  const blocks = (Object.keys(FONT_SLOT_CSS) as (keyof ResolvedFonts)[])
    .map((slot) => generateFontFaceBlock(fonts[slot], slot))
    .filter((block) => block !== '');
  if (blocks.length === 0) return '';
  return `${blocks.join('\n\n')}\n`;
}

/**
 * The code of `virtual:mordoc/page/<routePath>`, or null for an unknown path:
 * a content page's `PageData`, or an API page's `OperationView`. Both go the
 * same way, so API pages are split, preloaded and hydrated like any page.
 */
export function generatePageModule(routePath: string, data: MordocData): string | null {
  const page = data.pages.find((p) => p.entry.routePath === routePath);
  if (page) return `export default ${JSON.stringify(toPageData(page))};`;

  const operation = data.operations.find((view) => view.routePath === routePath);
  if (operation) return `export default ${JSON.stringify(operation)};`;

  return null;
}

/** The path of a file in the project, with forward slashes, or null outside it. `absPath` must be normalized. */
function forwardProjectRel(projectRoot: string, absPath: string): string | null {
  const rel = path.relative(projectRoot, absPath).split(path.sep).join('/');
  if (rel.startsWith('..')) return null;
  return rel;
}

function resolvedVirtualId(virtualId: string): string {
  return RESOLVED_PREFIX + virtualId;
}

/**
 * Marks a virtual module as stale. Every update ends in a `full-reload`, so
 * it doesn't call `server.reloadModule()`, which would send a `full-reload` of
 * its own too early. It is still needed: Vite keeps its cache in the dev
 * server, so the reloaded page would get the old module.
 */
function invalidateVirtualModule(server: ViteDevServer, virtualId: string): void {
  const resolvedId = resolvedVirtualId(virtualId);

  const clientMod = server.moduleGraph.getModuleById(resolvedId);
  if (clientMod) {
    server.moduleGraph.invalidateModule(clientMod);
  }
}

/** Marks every virtual module as stale, after a full run, where anything can have changed. */
function invalidateAllMordocVirtualModules(server: ViteDevServer, data: MordocData): void {
  for (const id of EAGER_VIRTUAL_IDS) {
    invalidateVirtualModule(server, id);
  }
  invalidateVirtualModule(server, FONT_FACE_CSS_ID);
  for (const routePath of allRoutePaths(data)) {
    invalidateVirtualModule(server, `${PAGE_MODULE_PREFIX}${routePath}`);
  }
}

type WatchEvent = 'add' | 'change' | 'unlink';

/** Handles the files that changed together in `content/`, `config/` and `api/`. */
async function applyMordocWatchBatch(
  server: ViteDevServer,
  projectRoot: string,
  batch: Map<string, WatchEvent>,
  getData: () => MordocData | null,
  setData: (next: MordocData) => void,
  verbose: boolean,
): Promise<void> {
  const data = getData();
  if (!data || batch.size === 0) return;

  const rels = [...batch.keys()]
    .map((abs) => ({ abs, rel: forwardProjectRel(projectRoot, abs) }))
    .filter((x): x is { abs: string; rel: string } => x.rel !== null);

  const contentEvents = rels.filter(({ rel }) => rel.startsWith('content/'));
  const configEvents = rels.filter(({ rel }) => rel.startsWith('config/'));
  const apiEvents = rels.filter(({ rel }) => rel.startsWith('api/'));

  const hasContentStructural = contentEvents.some(({ abs }) => batch.get(abs) !== 'change');

  // A navigation file with `operation` items needs the specs, so on a site
  // with API pages a change to it runs everything, as does a change to the
  // translations, which the navigation step below loads too.
  const navTouchesApi =
    data.operations.length > 0 &&
    configEvents.some(({ rel }) => rel.startsWith('config/navigation/'));

  // These run everything: an added or removed page, language.json (fallback
  // pages), variables.yaml (every page), anything in api/ (every API page)
  // and config/api.yaml (which specs are read).
  const needsFullPipeline =
    hasContentStructural ||
    apiEvents.length > 0 ||
    navTouchesApi ||
    configEvents.some(
      ({ rel }) =>
        rel === 'config/language.json' ||
        rel === 'config/variables.yaml' ||
        rel === 'config/api.yaml',
    );

  if (!needsFullPipeline) {
    try {
      const applied = await applyTargetedUpdate(
        server,
        projectRoot,
        data,
        batch,
        contentEvents,
        configEvents,
      );
      if (applied) return;
    } catch (err) {
      // Rerun everything instead, so a bug in the targeted update can't
      // leave the dev server serving stale or inconsistent data. The full
      // run lists the error, so it is only printed here with `verbose`, for
      // a bug in the targeted update. A full run that fails is not retried:
      // it would fail and list its problems again.
      if (verbose) {
        console.error(
          `[mordoc] targeted update failed, rerunning everything: ${describeError(err, verbose)}`,
        );
      }
    }
  }
  await rerunPipelineForDev(server, projectRoot, getData, setData, verbose);
}

/**
 * Updates only the parts of `data` the changed files affect, and marks only
 * their modules as stale. False when a full run is needed after all. Like
 * every update, it ends in a `full-reload`.
 */
async function applyTargetedUpdate(
  server: ViteDevServer,
  projectRoot: string,
  data: MordocData,
  batch: Map<string, WatchEvent>,
  contentEvents: { abs: string; rel: string }[],
  configEvents: { abs: string; rel: string }[],
): Promise<boolean> {
  let changed = false;
  // One report for the files saved together, so the author gets one list.
  const report = new BuildReport(projectRoot);

  const siteRel = 'config/site.json';
  if (configEvents.some(({ rel }) => rel === siteRel)) {
    const site = await loadSiteConfig(projectRoot);
    if (site.defaultLanguage !== data.site.defaultLanguage) return false;
    data.site = site;
    data.fonts = await loadFonts(projectRoot, site);
    invalidateVirtualModule(server, 'virtual:mordoc/site');
    invalidateVirtualModule(server, FONT_FACE_CSS_ID);
    changed = true;
  }

  const isNavStructureChange = configEvents.some(
    ({ rel }) =>
      rel.startsWith('config/navigation/') && !rel.startsWith('config/navigation/translations/'),
  );
  const isTranslationsChange = configEvents.some(({ rel }) =>
    rel.startsWith('config/navigation/translations/'),
  );

  // The links in the navigation, the header, the footer and the footer lines
  // in the translations are prepared together, because a footer line is also
  // a key in the translations; so all four are loaded again.
  if (isNavStructureChange || isTranslationsChange) {
    data.navigation = await loadNavigation(projectRoot);
    data.headerLinks = await loadHeaderLinks(projectRoot);
    data.footer = await loadFooterConfig(projectRoot);
    data.translations = await loadNavTranslations(
      projectRoot,
      data.language?.languages ?? [data.site.defaultLanguage],
      data.site.defaultLanguage,
    );
    for (const problem of prepareContentLinks(data, data.linkTargets, projectRoot)) {
      report.add(problem);
    }
    invalidateVirtualModule(server, 'virtual:mordoc/navigation');
    invalidateVirtualModule(server, 'virtual:mordoc/header-links');
    invalidateVirtualModule(server, 'virtual:mordoc/footer');
    invalidateVirtualModule(server, 'virtual:mordoc/translations');
    changed = true;
  }

  const isAssetsPath = (rel: string) => rel === 'config/assets' || rel.startsWith('config/assets/');
  if (configEvents.some(({ rel }) => isAssetsPath(rel))) {
    data.assets = await loadAssets(projectRoot);
    invalidateVirtualModule(server, 'virtual:mordoc/assets');
    changed = true;
  }

  for (const { abs, rel } of contentEvents) {
    if (batch.get(abs) !== 'change') continue;
    if (!rel.toLowerCase().endsWith('.md')) continue;

    // A default-language file is also the file of its fallback pages, so they
    // are all parsed again.
    const matchingPages = data.pages.filter((p) => path.normalize(p.entry.filePath) === abs);
    if (matchingPages.length === 0) return false;
    for (const page of matchingPages) {
      const reparsed = await reparsePage(page.entry, data.variables, data.linkTargets, report);
      replaceTransformedPage(data, reparsed);
      invalidateVirtualModule(server, `${PAGE_MODULE_PREFIX}${reparsed.entry.routePath}`);
    }
    changed = true;
  }
  report.print();

  if (changed) {
    server.ws.send({ type: 'full-reload', path: '*' });
  }
  return true;
}

/**
 * Runs the whole pipeline again, marks every module as stale, and reloads the
 * browser, for a change that can affect anything.
 */
async function rerunPipelineForDev(
  server: ViteDevServer,
  projectRoot: string,
  getData: () => MordocData | null,
  setData: (next: MordocData) => void,
  verbose: boolean,
): Promise<void> {
  const prev = getData();
  if (!prev) return;
  const next = await runPipeline(projectRoot, { verbose });
  setData(next);
  invalidateAllMordocVirtualModules(server, next);
  server.ws.send({ type: 'full-reload', path: '*' });
}

/** The dev server: the plugin runs the pipeline in `buildStart` and keeps the data for updates. */
interface MordocVitePluginDevOptions {
  projectRoot: string;
  mode: 'dev';
  /** True shows the detail of each warning, instead of a `--verbose` hint. */
  verbose?: boolean;
}

/**
 * The build, which runs the pipeline once and gives its `data` to both Vite
 * builds, after it changes the paths of the assets.
 */
interface MordocVitePluginBuildOptions {
  projectRoot: string;
  mode: 'build';
  data: MordocData;
}

/**
 * The options of {@link mordocVitePlugin}. Only the dev server watches the
 * files, and gives the assets their URLs; the build does that with
 * `copyAndRewriteAssets`.
 */
export type MordocVitePluginOptions = MordocVitePluginDevOptions | MordocVitePluginBuildOptions;

/** Marker in the `class` attribute of `<html>` in `index.html`. */
const HTML_CLASS_MARKER = '<!--html-class-->';

/**
 * Gives the site's data to the app as virtual modules.
 *
 * - `buildStart`: the dev server runs the pipeline; the build gives `data`.
 * - `resolveId` and `load`: the modules, by their id, and the page modules
 *   by `PAGE_MODULE_PREFIX`.
 * - `configureServer`, only in the dev server: watches `content/`, `config/`
 *   and `api/`, updates `data`, marks the changed modules as stale, and
 *   reloads the browser. See {@link applyMordocWatchBatch}.
 */
export function mordocVitePlugin(options: MordocVitePluginOptions): Plugin {
  // The build gives the data; the dev server makes it in `buildStart`.
  let data: MordocData | null = options.mode === 'dev' ? null : options.data;

  return {
    name: 'mordoc',

    async buildStart() {
      // The dev server runs the pipeline now, and keeps the data for updates.
      if (options.mode === 'dev') {
        data = await runPipeline(options.projectRoot, { verbose: options.verbose ?? false });
      }
    },

    configureServer(server) {
      if (options.mode === 'build') {
        return;
      }
      const projectRoot = options.projectRoot;
      let debounceTimer: ReturnType<typeof setTimeout> | null = null;
      const pending = new Map<string, WatchEvent>();

      /** Handles the events in `pending`, after the timer of `schedule`. */
      const flush = async () => {
        debounceTimer = null;
        if (pending.size === 0) return;
        if (!data) {
          // The first run isn't done yet; try again later, so no event is lost.
          debounceTimer = setTimeout(flush, 50);
          return;
        }
        // Events that come in during this update go to the next one.
        const batch = new Map(pending);
        pending.clear();

        const changedRels = [...batch.keys()]
          .map((abs) => forwardProjectRel(projectRoot, abs))
          .filter((rel): rel is string => rel !== null);
        const label = changedRels.length === 1 ? changedRels[0] : `${changedRels.length} files`;
        // The `done()` line names the files: without a terminal, only that
        // line is printed.
        const rebuildStep = beginStep(`${label} changed, catching up`);

        try {
          await applyMordocWatchBatch(
            server,
            projectRoot,
            batch,
            () => data,
            (next) => {
              data = next;
            },
            options.verbose ?? false,
          );
          rebuildStep.done(`${label} — back in sync`);
        } catch (err) {
          // The full run failed and listed its problems; the server keeps
          // running, and the next save tries again. Printed to the same
          // stream as the list, so it always comes after it.
          console.log(
            `[mordoc] watch update failed: ${describeError(err, options.verbose ?? false)}`,
          );
        }
      };

      /**
       * Records an event, and starts the timer again: `flush` runs 75ms after
       * the last event, because an editor often writes a file several times.
       */
      const schedule = (absPath: string, event: WatchEvent) => {
        pending.set(absPath, event);
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(flush, 75);
      };

      // Vite only watches imported files; these are read from disk.
      server.watcher.add(path.join(projectRoot, 'content'));
      server.watcher.add(path.join(projectRoot, 'config'));
      // The specs, examples and enrichment files change the API pages.
      server.watcher.add(path.join(projectRoot, 'api'));

      server.watcher.on('all', (event, rawPath) => {
        // Folders aren't handled.
        if (event !== 'add' && event !== 'change' && event !== 'unlink') return;
        const absPath = path.normalize(String(rawPath));
        const rel = forwardProjectRel(projectRoot, absPath);
        // Outside the project.
        if (!rel) return;
        // Only these folders change the data.
        if (!rel.startsWith('content/') && !rel.startsWith('config/') && !rel.startsWith('api/')) {
          return;
        }
        schedule(absPath, event as WatchEvent);
      });
    },

    // The header's top navigation row needs `has-topnav` on <html> before the
    // page's script runs, so the header has its final height from the first
    // paint. The build and the dev server both send index.html through here.
    transformIndexHtml(html) {
      if (!data) {
        throw new Error(
          'mordoc plugin: transformIndexHtml called before buildStart populated data.',
        );
      }
      return html.replace(HTML_CLASS_MARKER, data.navigation.kind === 'topnav' ? 'has-topnav' : '');
    },

    resolveId(id) {
      if (id === THEME_CSS_ID) {
        const themePath = path.join(options.projectRoot, 'config', 'styles', 'theme.css');
        return fs.existsSync(themePath) ? themePath : RESOLVED_THEME_CSS_EMPTY;
      }
      if (id.startsWith(COMPONENT_THEME_PREFIX)) {
        const name = id.slice(COMPONENT_THEME_PREFIX.length);
        const entry = COMPONENT_THEME_FILES.find((f) => f.name === name);
        if (!entry) return null;
        const filePath = path.join(options.projectRoot, 'config', 'styles', entry.filename);
        // Without the file, an id of its own that loads as empty, as for theme.css.
        return fs.existsSync(filePath) ? filePath : RESOLVED_PREFIX + id;
      }
      if (id === FONT_FACE_CSS_ID) {
        return RESOLVED_PREFIX + FONT_FACE_CSS_ID;
      }
      if (EAGER_VIRTUAL_IDS.includes(id) || isPageModuleId(id)) {
        return RESOLVED_PREFIX + id;
      }
      return null;
    },

    load(id) {
      if (id === RESOLVED_THEME_CSS_EMPTY) return '';
      if (id.startsWith(RESOLVED_PREFIX + COMPONENT_THEME_PREFIX)) return '';
      if (id === RESOLVED_PREFIX + FONT_FACE_CSS_ID) {
        if (!data) {
          throw new Error(`mordoc plugin: load("${id}") called before buildStart populated data.`);
        }
        // The dev server gives the fonts `/_assets/` URLs; the build did that already.
        const fonts = options.mode === 'dev' ? rewriteFontsForDev(data.fonts) : data.fonts;
        return generateFontFaceCss(fonts);
      }
      if (!id.startsWith(RESOLVED_PREFIX)) return null;
      const virtualId = id.slice(RESOLVED_PREFIX.length);
      const isEager = EAGER_VIRTUAL_IDS.includes(virtualId);
      const isPage = isPageModuleId(virtualId);
      if (!isEager && !isPage) return null;
      if (!data) {
        // `buildStart` makes `data` before any load; this shows if that changes.
        throw new Error(`mordoc plugin: load("${id}") called before buildStart populated data.`);
      }
      if (isEager) {
        // The dev server gives the assets `/_assets/` URLs; the build did that already.
        if (virtualId === 'virtual:mordoc/assets' && options.mode === 'dev') {
          return generateVirtualModule(virtualId, {
            ...data,
            assets: rewriteAssetsForDev(data.assets),
          });
        }
        return generateVirtualModule(virtualId, data);
      }
      const routePath = routePathFromPageModuleId(virtualId);
      const source = generatePageModule(routePath, data);
      if (source === null) {
        // `page-loaders` only has known pages, so this can't happen normally.
        throw new Error(`mordoc plugin: no page found for routePath "${routePath}" (id: ${id}).`);
      }
      return source;
    },
  };
}
