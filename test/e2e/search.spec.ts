/*
 * Tests of the search window on the components example site: which part of
 * a page each result links to and shows.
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
