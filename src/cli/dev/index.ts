/*
 * The `mordoc dev` command: the dev server, which renders the site in the
 * browser and updates it when a file changes.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs/promises';
import { mordocVitePlugin } from '../vite/plugin.js';
import { getMordocAppRoot, getPackageRoot } from '../vite/paths.js';

/** The markers in `index.html` that each request fills in. */
const SSR_LANG_MARKER = '<!--ssr-lang-->';
const SSR_HEAD_MARKER = '<!--ssr-head-->';
const SSR_OUTLET_MARKER = '<!--ssr-outlet-->';

export interface DevCommandOptions {
  projectRoot: string;
  /** The port, Vite's 5173 by default. */
  port?: number;
  /** True shows the detail of each warning, instead of a `--verbose` hint. */
  verbose?: boolean;
}

/**
 * Starts the dev server. It renders in the browser only: React mounts in the
 * empty `#app` with `createRoot`. Server-rendered HTML would show before
 * Vite adds the styles, and hydration would complain about differences.
 * `ArticlePage.tsx` and `LandingPage.tsx` set the title in the browser.
 * `mordoc build` renders on the server.
 */
export async function runDevCommand(options: DevCommandOptions): Promise<void> {
  const { projectRoot, port, verbose = false } = options;
  const mordocAppRoot = getMordocAppRoot();
  const templatePath = path.join(mordocAppRoot, 'index.html');

  console.log('\n  Mordoc dev\n');

  const server = await createServer({
    configFile: false,
    root: mordocAppRoot,
    publicDir: path.join(projectRoot, 'public'),
    appType: 'custom',
    plugins: [react(), mordocVitePlugin({ projectRoot, mode: 'dev', verbose })],
    server: {
      port,
      fs: {
        allow: [getPackageRoot()],
      },
    },
  });

  // Serves `config/assets/*` at `/_assets/*`, the URLs of the built site,
  // where `copyAndRewriteAssets` copies the files. The dev server doesn't copy
  // them, and Vite doesn't serve `config/assets/`, so this reads them from
  // there.
  server.middlewares.use(async (req, res, next) => {
    const url = (req.url ?? '').split('?')[0];
    if (!url.startsWith('/_assets/')) return next();
    const filename = url.slice('/_assets/'.length);
    // `filename` comes from the URL, so it is checked before it becomes a
    // file path:
    //   - No '/': the folder is flat, and `/_assets/../config/x.json` can't
    //     leave it.
    //   - No '..': on Windows, `path.join` also splits on '\', so
    //     `..\..\Windows\win.ini` would leave it.
    if (!filename || filename.includes('/') || filename.includes('..')) return next();
    // Fonts are in config/assets/fonts/, but have a URL in /_assets/ too, so
    // a file not found there is looked for in fonts/.
    const flatPath = path.join(projectRoot, 'config', 'assets', filename);
    const fontPath = path.join(projectRoot, 'config', 'assets', 'fonts', filename);
    let filePath = flatPath;
    try {
      await fs.access(flatPath);
    } catch {
      filePath = fontPath;
    }
    try {
      const content = await fs.readFile(filePath);
      const ext = path.extname(filename).slice(1).toLowerCase();
      const mime: Record<string, string> = {
        svg: 'image/svg+xml',
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        ico: 'image/x-icon',
        gif: 'image/gif',
        webp: 'image/webp',
        woff2: 'font/woff2',
        woff: 'font/woff',
        ttf: 'font/ttf',
      };
      res.setHeader('Content-Type', mime[ext] ?? 'application/octet-stream');
      res.statusCode = 200;
      res.end(content);
    } catch {
      next();
    }
  });

  // Serves `index.html` for the pages, such as `/getting-started`. A request
  // for a file, such as `.tsx` or `.css`, goes on to Vite. For each page:
  //   1. Read the template again, so a change to `src/app/index.html` needs
  //      no restart.
  //   2. `server.transformIndexHtml()`: Vite adds its scripts, and Mordoc's
  //      plugin writes the class of the top navigation.
  //   3. Fill in the markers: the favicon and `config/custom-head.html` in the
  //      head; `lang` and the content stay empty, because the browser renders
  //      the page. The browser also sets the title, and Vite adds the styles.
  server.middlewares.use(async (req, res, next) => {
    try {
      const url = req.url ?? '/';

      // A file goes on to Vite.
      const lastSegment = url.split('?')[0]?.split('/').pop() ?? '';
      if (lastSegment.includes('.')) {
        return next();
      }

      const rawTemplate = await fs.readFile(templatePath, 'utf-8');
      const transformed = await server.transformIndexHtml(url, rawTemplate);

      const faviconPath = path.join(projectRoot, 'config', 'assets', 'favicon.ico');
      let headHtml = '';
      try {
        await fs.access(faviconPath);
        headHtml = '<link rel="icon" href="/_assets/favicon.ico">';
      } catch {
        // The site has no favicon.
      }

      try {
        const customHead = (
          await fs.readFile(path.join(projectRoot, 'config', 'custom-head.html'), 'utf-8')
        ).trim();
        if (customHead) {
          headHtml += (headHtml ? '\n  ' : '') + customHead;
        }
      } catch {
        // The file is optional.
      }

      // `App.tsx` sets `lang` in the browser; an empty `lang` means an unknown
      // language until then.
      const finalHtml = transformed
        .replace(SSR_LANG_MARKER, '')
        .replace(SSR_HEAD_MARKER, headHtml)
        .replace(SSR_OUTLET_MARKER, '');

      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html');
      res.end(finalHtml);
    } catch (err) {
      if (err instanceof Error) {
        server.ssrFixStacktrace(err);
      }
      next(err);
    }
  });

  await server.listen();

  const resolvedPort = server.config.server.port ?? 5173;
  console.log(`\n  Mordoc dev server is up`);
  console.log(`  → http://localhost:${resolvedPort}/`);
  console.log(`  Project: ${projectRoot}\n`);
}
