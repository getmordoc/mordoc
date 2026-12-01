/*
 * The `mordoc build` command: builds the site as static files in `dist/`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { performance } from 'node:perf_hooks';
import { build as viteBuild } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs/promises';
import { runPipeline } from '../../core/pipeline.js';
import { mordocVitePlugin } from '../vite/plugin.js';
import { getMordocAppRoot } from '../vite/paths.js';
import { beginStep, formatBytes, formatElapsed } from '../../core/reporter.js';
import { runSsg } from './ssg-runner.js';
import { copyAndRewriteAssets } from './asset-rewrite.js';
import { runPagefindIndexer } from './pagefind-indexer.js';
import type { MordocData } from '../../types/pipeline.js';

export interface BuildCommandOptions {
  /** Absolute path to the user's project root. */
  projectRoot: string;
  /** True prints every warning, chunk and page, instead of a summary. */
  verbose?: boolean;
}

/** The folders the build writes to. */
interface BuildOutDirs {
  /** The built site, which the author puts on a host: HTML, JS, CSS and files. */
  clientOutDir: string;
  /**
   * The SSR bundle, which only the SSG runner uses during the build. It is in
   * `node_modules/.mordoc/`, which git ignores and which is known as a cache.
   */
  ssrOutDir: string;
}

function getOutDirs(projectRoot: string): BuildOutDirs {
  return {
    clientOutDir: path.join(projectRoot, 'dist'),
    ssrOutDir: path.join(projectRoot, 'node_modules', '.mordoc', 'ssr'),
  };
}

/** A chunk or file of a Vite build result, as a type of its own, so Rollup's types aren't needed. */
interface BuildOutputFile {
  type: 'chunk' | 'asset';
  fileName: string;
  code?: string;
  source?: string | Uint8Array;
}

function fileBytes(file: BuildOutputFile): number {
  if (typeof file.code === 'string') return Buffer.byteLength(file.code);
  if (typeof file.source === 'string') return Buffer.byteLength(file.source);
  if (file.source) return file.source.byteLength;
  return 0;
}

/**
 * The numbers of a Vite build to print: the number of JS chunks, the total
 * size, and the largest chunk, which shows when the bundle grows too much.
 * With `--verbose`, Vite prints its own table instead.
 */
function summarizeBuildOutput(result: unknown): string {
  const outputs: BuildOutputFile[] = Array.isArray(result)
    ? (result as { output: BuildOutputFile[] }[]).flatMap((r) => r.output)
    : (result as { output: BuildOutputFile[] }).output;

  let totalBytes = 0;
  let chunkCount = 0;
  let largest: { fileName: string; bytes: number } | null = null;

  for (const file of outputs) {
    const bytes = fileBytes(file);
    totalBytes += bytes;
    if (file.type === 'chunk') {
      chunkCount += 1;
      if (!largest || bytes > largest.bytes) largest = { fileName: file.fileName, bytes };
    }
  }

  const largestText = largest
    ? ` · largest: ${largest.fileName} (${formatBytes(largest.bytes)})`
    : '';
  return `${chunkCount} chunk${chunkCount === 1 ? '' : 's'} · ${formatBytes(totalBytes)}${largestText}`;
}

/**
 * Builds the site, like the dev server with Vite's `root` in Mordoc's own
 * `src/app/`: the site's data comes in through the plugin's virtual modules.
 * `configFile: false` ignores a `vite.config.js` in the site.
 *
 *   1. Run the pipeline once, and give its data to both Vite builds.
 *   2. Remove the old `dist/` and SSR bundle. Vite's `emptyOutDir` is careful
 *      with folders outside its `root`, so the build does it itself.
 *   3. Client build: `main.tsx` and each page's chunk in `dist/assets/`, the
 *      site's `public/` copied as it is, and `dist/index.html` with the
 *      script tag of the entry, which is the template of every page.
 *   4. SSR build: `entry-server.tsx` for Node in `node_modules/.mordoc/ssr/`,
 *      with each page's module as a file of its own, without `public/`.
 *   5. The SSG runner renders every page to HTML.
 *
 * It prints one line for each step; `--verbose` prints every warning, Vite's
 * table of chunks and every page.
 */
export async function runBuildCommand(options: BuildCommandOptions): Promise<void> {
  const { projectRoot, verbose = false } = options;
  const mordocAppRoot = getMordocAppRoot();
  const publicDir = path.join(projectRoot, 'public');
  const { clientOutDir, ssrOutDir } = getOutDirs(projectRoot);
  const buildStartedAt = performance.now();

  console.log('\n  Mordoc build');
  console.log(`  Project: ${projectRoot}\n`);

  const rawData = await runPipeline(projectRoot, { verbose, failOnContentErrors: true });

  const wipeStep = beginStep('clearing previous output');
  await fs.rm(clientOutDir, { recursive: true, force: true });
  await fs.rm(ssrOutDir, { recursive: true, force: true });
  wipeStep.done('cleared previous output');

  // Before both Vite builds, which import `virtual:mordoc/assets`, and the
  // SSG runner, which uses the same data. It also copies the files to
  // `dist/_assets/`, which `emptyOutDir: false` keeps.
  const assetsStep = beginStep('copying assets');
  const data = await copyAndRewriteAssets(rawData, clientOutDir);
  assetsStep.done('copied assets');

  const clientStep = beginStep('assembling the client bundle');
  const clientOutput = await viteBuild({
    configFile: false,
    root: mordocAppRoot,
    publicDir,
    logLevel: verbose ? 'info' : 'silent',
    plugins: [react(), mordocVitePlugin({ projectRoot, mode: 'build', data })],
    build: {
      outDir: clientOutDir,
      // The folder was cleared above, and `dist/_assets/` must stay.
      emptyOutDir: false,
      manifest: true,
      // The gzip sizes take time, and only Vite's table shows them.
      reportCompressedSize: verbose,
    },
  });
  clientStep.done(`client bundle · ${summarizeBuildOutput(clientOutput)}`);

  const ssrStep = beginStep('preparing the SSR bundle');
  const ssrOutput = await viteBuild({
    configFile: false,
    root: mordocAppRoot,
    // The SSR bundle doesn't need the site's `public/` files.
    publicDir: false,
    logLevel: verbose ? 'info' : 'silent',
    plugins: [react(), mordocVitePlugin({ projectRoot, mode: 'build', data })],
    build: {
      outDir: ssrOutDir,
      emptyOutDir: false,
      ssr: 'entry-server.tsx',
      reportCompressedSize: verbose,
    },
    ssr: {
      // Bundle every package, so the SSR bundle needs nothing else: from
      // `node_modules/.mordoc/ssr/`, Node can't find a package of Mordoc's
      // that isn't at the top of the site's `node_modules`.
      noExternal: true,
    },
  });
  ssrStep.done(`SSR bundle · ${summarizeBuildOutput(ssrOutput)}`);

  // The SSR bundle is ESM. Under `node_modules/`, Node would read it as
  // CommonJS and fail at its first `import`, so a package.json with
  // `"type": "module"` goes next to it, as other frameworks do.
  await fs.writeFile(path.join(ssrOutDir, 'package.json'), '{"type":"module"}\n', 'utf-8');

  await runSsg({ data, clientOutDir, ssrOutDir, verbose });

  // Nothing needs the SSR bundle anymore, so old chunks don't pile up.
  const cleanupStep = beginStep('cleaning up SSR intermediate');
  await fs.rm(ssrOutDir, { recursive: true, force: true });
  cleanupStep.done('cleaned up SSR intermediate');

  await verifyBuildOutput(data, clientOutDir);
  await writeSitemapAndRobots(data, clientOutDir);
  await runPagefindIndexer(data, clientOutDir, verbose);

  if (!verbose && data.apiWarnings > 0) {
    console.log(`\n⚠ ${data.apiWarnings} warning(s) — rerun with --verbose for detail`);
  }

  console.log(
    `\n✔ all done — build complete (${formatElapsed(performance.now() - buildStartedAt)})`,
  );
  console.log(`  output → ${clientOutDir}\n`);
}

/**
 * Writes `sitemap.xml` and `robots.txt`. The sitemap has every page that
 * isn't a fallback, also pages without a link in the navigation. Both use
 * `site.baseUrl`, a full URL without a slash at the end.
 */
async function writeSitemapAndRobots(data: MordocData, clientOutDir: string): Promise<void> {
  const { baseUrl } = data.site;

  /** XML needs `&` as `&amp;`. A page path has no `&`, but a base URL can. */
  const escapeXml = (v: string) => v.replace(/&/g, '&amp;');

  // A fallback page, also an API page in another language, has the default
  // language's page as its canonical URL, so it stays out of the sitemap.
  const indexedRoutes = [
    ...data.pages.filter((page) => !page.entry.isFallback).map((page) => page.entry.routePath),
    ...data.operations.filter((view) => !view.isFallback).map((view) => view.routePath),
  ].sort();

  const urlEntries = indexedRoutes
    .map((routePath) => `  <url>\n    <loc>${escapeXml(baseUrl + routePath)}</loc>\n  </url>`)
    .join('\n');

  const sitemap =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urlEntries +
    '\n' +
    '</urlset>\n';

  await fs.writeFile(path.join(clientOutDir, 'sitemap.xml'), sitemap, 'utf-8');

  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;

  await fs.writeFile(path.join(clientOutDir, 'robots.txt'), robots, 'utf-8');

  console.log(
    `✓ sitemap.xml (${indexedRoutes.length} URL${indexedRoutes.length === 1 ? '' : 's'}) · robots.txt`,
  );
}

/**
 * Checks the built site:
 *
 *   1. Every content page has its HTML file.
 *   2. The home page's hydration `<script>` still has Markdoc's `$$mdtype`.
 *      A replace text instead of a replace function turns `$$` into `$`,
 *      which breaks hydration. It is skipped for a site without content.
 */
async function verifyBuildOutput(
  data: Awaited<ReturnType<typeof runPipeline>>,
  clientOutDir: string,
): Promise<void> {
  for (const page of data.pages) {
    const routePath = page.entry.routePath;
    const expectedPath =
      routePath === '/'
        ? path.join(clientOutDir, 'index.html')
        : path.join(clientOutDir, routePath.slice(1), 'index.html');
    try {
      await fs.access(expectedPath);
    } catch {
      throw new Error(
        `mordoc build: expected ${expectedPath} for route "${routePath}", but the file is missing.`,
      );
    }
  }

  const hasRenderableContent = data.pages.length > 0;
  if (hasRenderableContent) {
    const rootHtml = await fs.readFile(path.join(clientOutDir, 'index.html'), 'utf-8');
    if (!rootHtml.includes('$$mdtype')) {
      throw new Error(
        'mordoc build: rendered dist/index.html does not contain "$$mdtype". ' +
          'The hydration data may have been mangled by string-form String.replace; ' +
          'check that all SSR template substitutions use the replacement-function form.',
      );
    }
  }
}
