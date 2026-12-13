/*
 * Tests that every text on the components example site gets another
 * background in dark mode: on every page, in the search and in the mobile
 * menu.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { BrowserContext, Page } from '@playwright/test';
import {
  test,
  expect,
  openPageInTheme,
  openSearch,
  textBackgrounds,
  type Theme,
} from './helpers.ts';

// The site is `examples/components`, which `playwright.config.ts` builds and
// serves.

/** Backgrounds that stay the same in dark mode on purpose. */
const SAME_IN_BOTH_THEMES = [
  // A primary button: the accent color.
  'rgb(216, 67, 21)',
  // The method of an API operation, POST: blue.
  'rgb(21, 101, 192)',
];

/** The path of every page of the site, from the site's sitemap. */
async function sitePages(page: Page): Promise<string[]> {
  const sitemap = await (await page.request.get('/sitemap.xml')).text();
  return [...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
}

/**
 * Opens a page in light and in dark mode, each in a new tab, does `prepare`
 * on it, and checks that each text has another background in dark mode. The
 * check is soft, so a test of several pages lists them all.
 */
async function expectDarkBackgrounds(
  context: BrowserContext,
  path: string,
  prepare: (page: Page) => Promise<void> = async () => {},
): Promise<void> {
  const backgroundsIn = async (theme: Theme) => {
    const page = await context.newPage();
    await openPageInTheme(page, path, theme);
    await prepare(page);
    const backgrounds = await textBackgrounds(page);
    await page.close();
    return backgrounds;
  };
  const light = await backgroundsIn('light');
  const dark = await backgroundsIn('dark');

  const unchanged = Object.entries(light)
    .filter(
      ([place, { background }]) =>
        background !== null &&
        !SAME_IN_BOTH_THEMES.includes(background) &&
        dark[place]?.background === background,
    )
    .map(([, { text, background }]) => `"${text}" on ${background}`);
  expect.soft(unchanged, `texts with the same background in dark mode on ${path}`).toEqual([]);
}

test.describe('every text gets another background in dark mode', () => {
  test('on every page', async ({ page, context }) => {
    const paths = await sitePages(page);
    expect(paths.length, 'pages in the sitemap').toBeGreaterThan(0);
    for (const path of paths) await expectDarkBackgrounds(context, path);
  });

  test('in the search with results', async ({ context }) => {
    await expectDarkBackgrounds(context, '/', async (page) => {
      const search = await openSearch(page);
      await page.keyboard.type('card');
      await expect(search.getByRole('option').nth(1)).toBeVisible();
    });
  });

  test('in the mobile menu', async ({ context }) => {
    await expectDarkBackgrounds(context, '/guide/code', async (page) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await page.getByRole('button', { name: 'Open menu' }).click();
      await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
    });
  });
});
