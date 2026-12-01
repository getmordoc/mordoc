/*
 * The app in the browser: puts the site's data together from the virtual
 * modules, and hydrates the page the server rendered.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import site from 'virtual:mordoc/site';
import language from 'virtual:mordoc/language';
import navigation from 'virtual:mordoc/navigation';
import assets from 'virtual:mordoc/assets';
import pagesIndex from 'virtual:mordoc/pages-index';
import translations from 'virtual:mordoc/translations';
import headerLinks from 'virtual:mordoc/header-links';
import footer from 'virtual:mordoc/footer';
import type { ShellData } from '../types/pipeline.js';
import './index.css';
import { MordocDataContext } from './data-context.js';
import { createAppRouter } from './routes.js';
// The site's own fonts, after the default fonts of index.css and before
// theme.css.
import 'virtual:mordoc/font-face.css';
// theme.css after the components' :root variables, so the site's own win.
import 'virtual:mordoc/theme';
// The components' style files, config/styles/<name>.css, after theme.css,
// so they win over it; empty without the file. See COMPONENT_THEME_FILES in
// src/cli/vite/plugin.ts.
import 'virtual:mordoc/theme/app';
import 'virtual:mordoc/theme/sidenav';
import 'virtual:mordoc/theme/header';
import 'virtual:mordoc/theme/header-links';
import 'virtual:mordoc/theme/topnav';
import 'virtual:mordoc/theme/language-picker';
import 'virtual:mordoc/theme/theme-toggle';
import 'virtual:mordoc/theme/search-bar';
import 'virtual:mordoc/theme/search-modal';
import 'virtual:mordoc/theme/content';
import 'virtual:mordoc/theme/article-page';
import 'virtual:mordoc/theme/not-found';
import 'virtual:mordoc/theme/route-error';
import 'virtual:mordoc/theme/skeleton';
import 'virtual:mordoc/theme/toc';
import 'virtual:mordoc/theme/hero';
import 'virtual:mordoc/theme/section';
import 'virtual:mordoc/theme/diagram';
import 'virtual:mordoc/theme/image';
import 'virtual:mordoc/theme/clip';
import 'virtual:mordoc/theme/video-embed';
import 'virtual:mordoc/theme/code-block';
import 'virtual:mordoc/theme/callout';
import 'virtual:mordoc/theme/card';
import 'virtual:mordoc/theme/button';
import 'virtual:mordoc/theme/accordion';

// Only this file imports the virtual modules; the components read them with
// `useMordocData()`. The server gets the same `ShellData` in `render()`.
// `hydrationData` comes from the script `<StaticRouterProvider>` wrote, so the
// router doesn't load the first page's chunk again.

// React Router stores the scroll position on every exit, also a reload, and
// would jump to it after the reload. Removing it before hydration stops that.
if (
  (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)
    ?.type === 'reload'
) {
  try {
    sessionStorage.removeItem('react-router-scroll-positions');
  } catch {
    // Some private modes have no sessionStorage.
  }
}

const container = document.getElementById('app');
if (!container) {
  throw new Error('mordoc: #app element not found in HTML shell');
}

const shellData: ShellData = {
  site,
  language,
  navigation,
  assets,
  pagesIndex,
  translations,
  headerLinks,
  footer,
};

const hydrationData = window.__staticRouterHydrationData;
const router = createAppRouter(hydrationData);

const app = (
  <StrictMode>
    <MordocDataContext.Provider value={shellData}>
      <RouterProvider router={router} />
    </MordocDataContext.Provider>
  </StrictMode>
);

// The built site has the server's HTML, which is hydrated; the dev server's
// page is empty, so the app mounts.
if (hydrationData) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
