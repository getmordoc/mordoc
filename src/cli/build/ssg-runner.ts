/*
 * Renders every page of the site to a static HTML file, with its own <head>.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import path from 'node:path';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { toShellData } from '../../core/pipeline.js';
import { beginStep } from '../../core/reporter.js';
import type { MordocData, ShellData } from '../../types/pipeline.js';
import type { SiteConfig } from '../../types/site.js';

/**
 * What `buildHeadHtml` needs from a page, so a content page and an API page,
 * which has no frontmatter, share one `<head>`.
 */
interface RouteHead {
  routePath: string;
  language: string;
  title: string;
  description: string | undefined;
  /**
   * True for a page in another language that shows the default language: a
   * page without a translation, or an API page, which is the same in every
   * language.
   */
  isFallback: boolean;
}

/** The markers in `index.html` that each page fills in. */
const SSR_LANG_MARKER = '<!--ssr-lang-->';
const SSR_HEAD_MARKER = '<!--ssr-head-->';
const SSR_OUTLET_MARKER = '<!--ssr-outlet-->';

/** What `entry-server.tsx` exports, as a type here, so the SSR bundle needs no import. */
interface ServerRender {
  render: (request: Request, data: ShellData) => Promise<{ html: string }>;
}

export interface SsgRunnerOptions {
  /** The same data the Vite plugin used, so the pages match the client build's chunks. */
  data: MordocData;
  /**
   * Where Vite wrote the client build and its `index.html`, with the script
   * tag in place. The pages are written here too.
   */
  clientOutDir: string;
  /** Where Vite wrote the SSR bundle, with `render()` in `entry-server.js`. The build removes it afterwards. */
  ssrOutDir: string;
  /** True prints a line for each page, instead of one line that counts. */
  verbose: boolean;
}

/**
 * The first sentence of a rendered text, at most 160 characters, which search
 * engines show, for an API page's `<meta name="description">`.
 */
function firstSentence(tree: unknown): string | undefined {
  if (!tree) return undefined;

  let text = '';
  const walk = (node: unknown): void => {
    if (text.length > 300) return;
    if (typeof node === 'string') {
      text += node;
      return;
    }
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    if (typeof node === 'object' && node !== null && 'children' in node) {
      walk((node as { children: unknown }).children);
      // A space between blocks, or "capture." and the next heading would
      // become "capture.Idempotency", and the end of the sentence below, a
      // full stop followed by a space, wouldn't be found.
      text += ' ';
    }
  };
  walk(tree);

  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed === '') return undefined;

  const boundary = collapsed.search(/[.!?](\s|$)/);
  if (boundary !== -1 && boundary < 160) return collapsed.slice(0, boundary + 1);
  return collapsed.length > 160 ? `${collapsed.slice(0, 157)}…` : collapsed;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * The `<head>` of a page, for `<!--ssr-head-->`. The title is
 * `Page Title — Site Name`, as `ArticlePage.tsx` and `LandingPage.tsx` set it
 * in the browser.
 *
 * - Always: `<title>`, the canonical URL and `og:url`, `og:title` and
 *   `og:description`, which is the site's description when the page has
 *   none; the page's description and the favicon when there are.
 * - From `site.metadata`: `og:type` and `og:image`, and the Twitter Card tags
 *   only with `twitterCard`, without which the others do nothing.
 */
function buildHeadHtml(route: RouteHead, site: SiteConfig, faviconUrl: string | null): string {
  const routePath = route.routePath;
  const pageTitle = route.title;
  const title = pageTitle
    ? `${escapeHtml(pageTitle)} — ${escapeHtml(site.name)}`
    : escapeHtml(site.name);

  // For the social media tags, the site's description when the page has none.
  const pageDescription = route.description;
  const socialDescription = pageDescription ?? site.description;

  // A fallback page shows the default language, so its canonical URL is the
  // default language's page, where search engines then rank it.
  let canonicalRoutePath = routePath;
  if (route.isFallback) {
    const prefix = `/${route.language}`;
    canonicalRoutePath = routePath === prefix ? '/' : routePath.slice(prefix.length);
  }
  const canonicalUrl = `${site.baseUrl}${canonicalRoutePath}`;
  const meta = site.metadata;

  const parts = [`<title>${title}</title>`];

  if (pageDescription) {
    parts.push(`<meta name="description" content="${escapeHtml(pageDescription)}">`);
  }

  if (faviconUrl) {
    parts.push(`<link rel="icon" href="${escapeHtml(faviconUrl)}">`);
  }

  parts.push(`<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`);

  // OpenGraph
  parts.push(`<meta property="og:url" content="${escapeHtml(canonicalUrl)}">`);
  parts.push(`<meta property="og:title" content="${escapeHtml(title)}">`);
  if (socialDescription) {
    parts.push(`<meta property="og:description" content="${escapeHtml(socialDescription)}">`);
  }
  if (meta?.ogType) {
    parts.push(`<meta property="og:type" content="${escapeHtml(meta.ogType)}">`);
  }
  if (meta?.ogImage) {
    parts.push(`<meta property="og:image" content="${escapeHtml(site.baseUrl + meta.ogImage)}">`);
  }

  // Twitter Card, only with `twitter:card`, without which the others do nothing.
  if (meta?.twitterCard) {
    parts.push(`<meta name="twitter:card" content="${escapeHtml(meta.twitterCard)}">`);
    if (meta.twitterSite) {
      parts.push(`<meta name="twitter:site" content="${escapeHtml(meta.twitterSite)}">`);
    }
    parts.push(`<meta name="twitter:title" content="${escapeHtml(title)}">`);
    if (socialDescription) {
      parts.push(`<meta name="twitter:description" content="${escapeHtml(socialDescription)}">`);
    }
    if (meta.ogImage) {
      parts.push(
        `<meta name="twitter:image" content="${escapeHtml(site.baseUrl + meta.ogImage)}">`,
      );
    }
  }

  return parts.join('\n  ');
}

/**
 * The file of a page: `/flight-manual` gets `dist/flight-manual/index.html`,
 * which every static host serves with or without a slash at the end, and `/`
 * gets `dist/index.html`. A slash at the end of the path, which the pipeline
 * never gives, would make `dist/foo//index.html`; that is guarded here.
 */
function toOutputPath(routePath: string, clientOutDir: string): string {
  if (routePath === '/') return path.join(clientOutDir, 'index.html');
  if (!routePath.startsWith('/') || routePath.endsWith('/')) {
    throw new Error(
      `mordoc build: invalid routePath "${routePath}". ` +
        `Expected an absolute, slashless path like "/flight-manual".`,
    );
  }
  return path.join(clientOutDir, routePath.slice(1), 'index.html');
}

/**
 * Renders every page to a static HTML file in `clientOutDir`. For each page:
 *
 *   1. Make a `Request` for its path; `render` only reads the path, so the
 *      `http://localhost` origin only has to be a valid URL.
 *   2. Call `render()` of the SSR bundle, which renders the page and adds a
 *      `<script>` with its data for hydration.
 *   3. Fill in the markers of `index.html` with a replace function: a
 *      replace text would turn the `$$` of Markdoc's `$$mdtype` in that
 *      script into `$`, which breaks hydration.
 *   4. Write the page's file, with its folders.
 *
 * The SSR bundle is imported with `pathToFileURL`, because Node's `import()`
 * doesn't take a full Windows path.
 */
export async function runSsg(options: SsgRunnerOptions): Promise<void> {
  const { data, clientOutDir, ssrOutDir, verbose } = options;

  const templatePath = path.join(clientOutDir, 'index.html');
  const template = await fs.readFile(templatePath, 'utf-8');

  const ssrEntryPath = path.join(ssrOutDir, 'entry-server.js');
  const ssrEntryUrl = pathToFileURL(ssrEntryPath).href;
  const ssrModule = (await import(ssrEntryUrl)) as ServerRender;
  if (typeof ssrModule.render !== 'function') {
    throw new Error(
      `mordoc build: SSR bundle at ${ssrEntryPath} did not export a render() function.`,
    );
  }

  const shellData = toShellData(data);

  // The API pages are rendered too, so search engines and Pagefind, which
  // reads the built HTML, find them.
  const routes: RouteHead[] = [
    ...data.pages.map((page) => ({
      routePath: page.entry.routePath,
      language: page.entry.language,
      title: page.frontmatter.title,
      description: page.frontmatter.description,
      isFallback: page.entry.isFallback === true,
    })),
    ...data.operations.map((view) => ({
      routePath: view.routePath,
      language: view.language,
      title: view.summary,
      // The text is a rendered tree, so the description is its first sentence.
      description: firstSentence(view.narrative) ?? `${view.method} ${view.path}`,
      isFallback: view.isFallback === true,
    })),
  ];

  const total = routes.length;
  const progress = verbose ? null : beginStep('laying out pages as static HTML');
  let done = 0;

  for (const route of routes) {
    const routePath = route.routePath;
    const request = new Request(`http://localhost${routePath}`);
    const { html: appHtml } = await ssrModule.render(request, shellData);

    const headHtml = buildHeadHtml(route, data.site, data.assets.favicon);
    const fullHeadHtml = data.customHead ? `${headHtml}\n  ${data.customHead}` : headHtml;
    // A language code has no `$`, so a replace text is safe here.
    const withLang = template.replace(SSR_LANG_MARKER, route.language);
    const withHead = withLang.replace(SSR_HEAD_MARKER, () => fullHeadHtml);
    const finalHtml = withHead.replace(SSR_OUTLET_MARKER, () => appHtml);

    const outPath = toOutputPath(routePath, clientOutDir);
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, finalHtml, 'utf-8');

    done += 1;
    if (verbose) {
      const relOut = path.relative(clientOutDir, outPath).replace(/\\/g, '/');
      console.log(`  ${routePath.padEnd(40)} → ${relOut}`);
    } else {
      progress?.update(`laying out pages as static HTML... ${done}/${total}`);
    }
  }

  if (progress) {
    const languageCount = data.language?.languages.length ?? 1;
    progress.done(
      `${total} route${total === 1 ? '' : 's'} rendered across ${languageCount} language${languageCount === 1 ? '' : 's'}`,
    );
  }
}
