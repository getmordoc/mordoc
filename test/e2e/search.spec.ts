/*
 * Tests of the search window on the components example site: which part of
 * a page each result links to and shows, and opening a result with Enter and
 * with the mouse.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Locator, Page } from '@playwright/test';
import { test, expect, openSearch } from './helpers.ts';

// The site is `examples/components`, which `playwright.config.ts` builds and
// serves. The page "Search titles" exists for these tests: its title and its
// section "Search titles in sections" have the same words, "lighthouse" is
// only before its first heading, and "marina" only in that section.

const SEARCH_TITLES = '/guide/search-titles';
const SECTION = 'search-titles-in-sections';

/**
 * Opens the search with a click on the header's search button, so that button
 * gets focus back when the search closes. The click does nothing until React
 * has hydrated, so it is repeated every 100 ms until the search shows.
 */
async function openSearchByClick(page: Page): Promise<Locator> {
  const search = page.getByRole('dialog', { name: 'Search' });
  const field = search.getByRole('combobox', { name: 'Search' });
  while (!(await field.isVisible())) {
    await page
      .locator('header')
      .getByRole('button', { name: /Search/ })
      .click();
    await page.waitForTimeout(100);
  }
  return search;
}

/** Searches the site, and gives the result that leads to `href`, once it is shown. */
async function findResult(page: Page, query: string, href: string): Promise<Locator> {
  await page.goto('/');
  const search = await openSearch(page);
  await search.getByRole('combobox').fill(query);
  const result = search.locator(`[role="option"][href="${href}"]`);
  await expect(result).toBeVisible();
  return result;
}

test.describe('the part of a page a search result links to', () => {
  test('a search for the words of a title links to the top of the page, also when a section matches too', async ({
    page,
  }) => {
    const result = await findResult(page, 'search titles', SEARCH_TITLES);

    await expect(result).not.toContainText('Search titles in sections');
    await result.click();
    await expect(page).toHaveURL(new RegExp(`${SEARCH_TITLES}$`));
    await expect(page.getByRole('heading', { level: 1, name: 'Search titles' })).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('a search for the title of a page with sections links to the top of the page', async ({
    page,
  }) => {
    const result = await findResult(page, 'callouts', '/guide/callouts');

    await expect(result.getByText('Callouts', { exact: true })).toBeVisible();
    await expect(result).not.toContainText('With a title');
  });

  test('a search for a word only in a section links to that section and shows its heading', async ({
    page,
  }) => {
    const result = await findResult(page, 'marina', `${SEARCH_TITLES}#${SECTION}`);

    await expect(result).toContainText('Search titles in sections');
    await result.click();
    await expect(page).toHaveURL(new RegExp(`${SEARCH_TITLES}#${SECTION}$`));
    await expect(page.locator(`#${SECTION}`)).toBeInViewport();
  });

  test('a search for a word only before the first heading links to the top of the page, with no section line', async ({
    page,
  }) => {
    const result = await findResult(page, 'lighthouse', SEARCH_TITLES);

    await expect(result).not.toContainText('Search titles in sections');
  });
});

test.describe('the navigation path of a search result', () => {
  test('a result for an article shows the groups that lead to it, above its title', async ({
    page,
  }) => {
    const result = await findResult(page, 'search titles', SEARCH_TITLES);
    const path = result.getByText('Guide › Components', { exact: true });
    const title = result.getByText('Search titles', { exact: true });

    await expect(path).toBeVisible();
    const pathBox = await path.boundingBox();
    const titleBox = await title.boundingBox();
    expect(pathBox && titleBox && pathBox.y < titleBox.y).toBe(true);
  });

  test('a result for an API page shows the groups that lead to it', async ({ page }) => {
    const result = await findResult(page, 'create order', '/orders/create-order');

    await expect(result.getByText('API › Orders', { exact: true })).toBeVisible();
  });

  test('a result for the home page shows the path "Home"', async ({ page }) => {
    const result = await findResult(page, 'showcasing', '/');

    await expect(result.getByText('Home', { exact: true })).toBeVisible();
  });

  test('a screen reader reads the title of a result before its path', async ({ page }) => {
    const result = await findResult(page, 'search titles', SEARCH_TITLES);

    await expect(result).toHaveAccessibleName(/^Search titles\s*Guide › Components/);
  });

  test('the breadcrumb above the title of a page still shows its whole trail', async ({ page }) => {
    await page.goto('/guide/callouts');

    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveText(
      /^Home\s*Guide\s*Components\s*Callouts$/,
    );
  });
});

test.describe('opening a search result', () => {
  /** Opens the search with a click and searches for "marina"; gives the search and its first result. */
  async function searchForMarina(page: Page): Promise<{ search: Locator; first: Locator }> {
    await page.goto('/');
    const search = await openSearchByClick(page);
    await search.getByRole('combobox').fill('marina');
    const first = search.getByRole('option').first();
    await expect(first).toHaveAttribute('href', `${SEARCH_TITLES}#${SECTION}`);
    return { search, first };
  }

  test('Enter on a result opens its page and closes the search', async ({ page }) => {
    const { search } = await searchForMarina(page);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${SEARCH_TITLES}#${SECTION}$`));
    await expect(search).toBeHidden();
  });

  test('a click on a result opens its page and closes the search', async ({ page }) => {
    const { search, first } = await searchForMarina(page);
    await first.click();
    await expect(page).toHaveURL(new RegExp(`${SEARCH_TITLES}#${SECTION}$`));
    await expect(search).toBeHidden();
  });

  test('Enter without results keeps the search open with its query', async ({ page }) => {
    await page.goto('/');
    const search = await openSearchByClick(page);
    const field = search.getByRole('combobox');
    await field.fill('zzqxv');
    await expect(search.getByText('No results for “zzqxv”')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/$/);
    await expect(search).toBeVisible();
    await expect(field).toHaveValue('zzqxv');
    await expect(field).toBeFocused();
  });
});
