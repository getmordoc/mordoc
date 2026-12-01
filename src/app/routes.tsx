/*
 * The routes of the app: one for each page, and one for a page that doesn't
 * exist.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { HydrationState, RouteObject } from 'react-router';
import { createBrowserRouter } from 'react-router';
import pagesIndex from 'virtual:mordoc/pages-index';
import loaders from 'virtual:mordoc/page-loaders';
import { App } from './App.js';
import { Content } from './components/Content.js';
import { Operation } from './openapi/Operation.js';
import { NotFound } from './pages/not-found/NotFound.js';
import { RouteError } from './pages/route-error/RouteError.js';

/**
 * The layout of a page, set here on each route, where `kind` and `layout` are
 * known. `App` (the side navigation and menu) and `Content` (a landing page
 * or an article) read it with `useMatches()`, not from the frontmatter.
 */
export type LayoutKind = 'landing' | 'article' | 'operation';

/**
 * The routes: `App` with a route for each page, at its full `routePath`, and
 * `*` for a page that doesn't exist. Each loader imports the page's module
 * through `page-loaders`, whose fixed `import()`s let Vite split the pages:
 * in the browser over HTTP, and in the build from the SSR bundle. The SSR
 * entry uses the same routes.
 */
export function buildRoutes(): RouteObject[] {
  const pageRoutes: RouteObject[] = pagesIndex.map((pageIndex) => {
    const pageLoader = loaders[pageIndex.routePath];
    if (!pageLoader) {
      // The plugin makes `page-loaders` and `pages-index` from the same list;
      // a difference shows here at the start, not when a reader clicks.
      throw new Error(
        `mordoc: no page loader found for routePath "${pageIndex.routePath}". ` +
          `virtual:mordoc/pages-index and virtual:mordoc/page-loaders are out of sync.`,
      );
    }
    // A content page and an API page load the same way; `kind` only picks the
    // component.
    const layoutKind: LayoutKind =
      pageIndex.kind === 'operation'
        ? 'operation'
        : pageIndex.layout === 'landing'
          ? 'landing'
          : 'article';
    const common = {
      loader: async () => (await pageLoader()).default,
      Component: pageIndex.kind === 'operation' ? Operation : Content,
      handle: { layout: layoutKind },
    };
    return pageIndex.routePath === '/'
      ? { index: true, ...common }
      : { path: pageIndex.routePath, ...common };
  });

  return [
    {
      path: '/',
      Component: App,
      HydrateFallback: () => null,
      children: [
        // Without a path, so an error shows in App's <Outlet />, with the
        // header and side navigation.
        {
          ErrorBoundary: RouteError,
          children: [
            ...pageRoutes,
            { path: '*', Component: NotFound, handle: { layout: 'article' as LayoutKind } },
          ],
        },
      ],
    },
  ];
}

/**
 * The router in the browser, for `main.tsx`. With `hydrationData`, the data
 * the server wrote in `window.__staticRouterHydrationData`, it doesn't load
 * the first page again.
 */
export function createAppRouter(hydrationData?: HydrationState) {
  return createBrowserRouter(buildRoutes(), { hydrationData });
}
