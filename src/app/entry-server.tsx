/*
 * Renders one page to HTML on the server, for the build.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import type { ShellData } from '../types/pipeline.js';
import { MordocDataContext } from './data-context.js';
import { buildRoutes } from './routes.js';

/**
 * Renders one page to HTML, for the SSG runner, without Vite:
 *
 *   1. The routes, from `buildRoutes`, as in the browser.
 *   2. `createStaticHandler.query(request)` runs the page's loader, which
 *      imports its `virtual:mordoc/page/...` module from the SSR bundle.
 *   3. `<StaticRouterProvider>` renders the page.
 *   4. Inside `MordocDataContext.Provider` and `StrictMode`, as `main.tsx`
 *      does, or hydration would find differences.
 *
 * It throws when a loader gives a `Response`, such as a redirect, which
 * isn't supported.
 */
export async function render(request: Request, data: ShellData): Promise<{ html: string }> {
  const routes = buildRoutes();
  const handler = createStaticHandler(routes);
  const context = await handler.query(request);

  if (context instanceof Response) {
    throw new Error(
      `mordoc render: static handler returned Response (status ${context.status}). ` +
        'Redirects/responses from loaders are not yet supported in the SSR path.',
    );
  }

  const router = createStaticRouter(routes, context);

  const html = renderToString(
    <StrictMode>
      <MordocDataContext.Provider value={data}>
        <StaticRouterProvider router={router} context={context} />
      </MordocDataContext.Provider>
    </StrictMode>,
  );

  return { html };
}
