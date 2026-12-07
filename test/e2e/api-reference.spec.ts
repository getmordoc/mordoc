/*
 * Browser tests for the API reference of the components example site: links
 * to nested fields of an operation page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Locator, Page } from '@playwright/test';
import { test, expect } from './helpers.ts';

// The site is `examples/components`, which `playwright.config.ts` builds and
// serves; its operation Create order is at /orders/create-order. Opening
// fields and scrolling to them work the same in both themes, so these tests
// run in the `light` project only.
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'light', 'The theme changes nothing here.');
});

const CREATE_ORDER = '/orders/create-order';

/** The heading of a field on the operation page, found by its path, such as "customer.email". */
function field(page: Page, path: string): Locator {
  return page.locator(`[id="${path}"]`);
}

/**
 * Makes the browser's CPU 4 times slower, before the page loads. The page
 * then takes longer to open the parents of a field, as on a slow device, so a
 * scroll that doesn't wait for them misses the field.
 */
async function slowDownCpu(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}

/**
 * Checks that a field is at the top of the content area: its top edge is below
 * the bottom of the site's header, by less than 100 pixels, and the page is
 * scrolled down.
 */
async function expectAtTopOfContent(page: Page, path: string): Promise<void> {
  const header = page.getByRole('banner');
  const target = field(page, path);
  await expect
    .poll(async () => {
      const headerBox = await header.boundingBox();
      const fieldBox = await target.boundingBox();
      const scrollY = await page.evaluate(() => window.scrollY);
      if (!headerBox || !fieldBox) return 'not shown';
      const gap = fieldBox.y - (headerBox.y + headerBox.height);
      return gap >= 0 && gap < 100 && scrollY > 0 ? 'at the top' : `${gap}px below the header`;
    })
    .toBe('at the top');
}

/** Checks that a field with fields of its own shows them. */
async function expectExpanded(page: Page, path: string): Promise<void> {
  await expect(page.locator(`[aria-controls="${path}-children"]`)).toHaveAttribute(
    'aria-expanded',
    'true',
  );
}

/** Searches the site for a word, and gives the result that leads to a path, once it is shown. */
async function findSearchResult(page: Page, word: string, href: string): Promise<Locator> {
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog');
  await search.getByRole('combobox').fill(word);
  const result = search.locator(`[role="option"][href="${href}"]`);
  await expect(result).toBeVisible();
  return result;
}

test.describe('links to nested fields', () => {
  test('a link to a field two levels down, opened in a new tab, shows the field at the top of the content', async ({
    page,
  }) => {
    await slowDownCpu(page);
    await page.goto(`${CREATE_ORDER}#customer.address.city`);

    await expectExpanded(page, 'customer');
    await expectExpanded(page, 'customer.address');
    await expectAtTopOfContent(page, 'customer.address.city');
  });

  test('a link to a field one level down, opened in a new tab, shows the field at the top of the content', async ({
    page,
  }) => {
    await slowDownCpu(page);
    await page.goto(`${CREATE_ORDER}#customer.email`);

    await expectExpanded(page, 'customer');
    await expectAtTopOfContent(page, 'customer.email');
  });

  test('a link to a field of a response opens its status tab and shows the field at the top of the content', async ({
    page,
  }) => {
    await page.goto(`${CREATE_ORDER}#response-404-error.code`);

    await expect(page.getByRole('tab', { name: '404' })).toHaveAttribute('aria-selected', 'true');
    await expectExpanded(page, 'response-404-error');
    await expectAtTopOfContent(page, 'response-404-error.code');
  });

  test('a search result for a nested field shows the field at the top of the content', async ({
    page,
  }) => {
    await page.goto('/');
    const result = await findSearchResult(page, 'city', `${CREATE_ORDER}#customer.address.city`);

    // Only what follows the click races, so only that runs slower.
    await slowDownCpu(page);
    await result.click();

    await expect(page).toHaveURL(new RegExp(`${CREATE_ORDER}#customer\\.address\\.city$`));
    await expectAtTopOfContent(page, 'customer.address.city');
  });
});
