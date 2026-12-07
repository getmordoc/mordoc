/*
 * Browser tests for the API reference of the components example site: links
 * to nested fields of an operation page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Locator, Page } from '@playwright/test';
import { test, expect, delayHydration, openSearch } from './helpers.ts';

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

/** The button that shows or hides the fields of a field. */
function expandButton(page: Page, path: string): Locator {
  return page.locator(`[aria-controls="${path}-children"]`);
}

/** Checks that a field with fields of its own shows them. */
async function expectExpanded(page: Page, path: string): Promise<void> {
  await expect(expandButton(page, path)).toHaveAttribute('aria-expanded', 'true');
}

/** Checks that a field with fields of its own hides them. */
async function expectCollapsed(page: Page, path: string): Promise<void> {
  await expect(expandButton(page, path)).toHaveAttribute('aria-expanded', 'false');
}

/**
 * Clicks a button where it is, also below the screen. Playwright's `click()`
 * would first scroll it into view, and the page must not move but by itself.
 */
async function clickInPlace(button: Locator): Promise<void> {
  await button.dispatchEvent('click');
}

/** How far the page is scrolled down, in pixels. */
function scrollY(page: Page): Promise<number> {
  return page.evaluate(() => window.scrollY);
}

/** Searches the site for a word, and gives the result that leads to a path, once it is shown. */
async function findSearchResult(page: Page, word: string, href: string): Promise<Locator> {
  const search = await openSearch(page);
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
    await delayHydration(page);
    await page.goto('/');
    const result = await findSearchResult(page, 'city', `${CREATE_ORDER}#customer.address.city`);

    // Only what follows the click races, so only that runs slower.
    await slowDownCpu(page);
    await result.click();

    await expect(page).toHaveURL(new RegExp(`${CREATE_ORDER}#customer\\.address\\.city$`));
    await expectAtTopOfContent(page, 'customer.address.city');
  });
});

// After each action, the test waits for what the action shows, then reads the
// scroll position: the page would scroll in the same render that shows it.
test.describe('scrolling only in response to a link', () => {
  test('after a link has scrolled to a field, expanding and collapsing fields and switching responses leave the page where it is', async ({
    page,
  }) => {
    await page.goto(`${CREATE_ORDER}#customer.address.city`);
    await expectAtTopOfContent(page, 'customer.address.city');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => scrollY(page)).toBe(0);

    await clickInPlace(expandButton(page, 'items'));
    await expectExpanded(page, 'items');
    expect(await scrollY(page)).toBe(0);

    await clickInPlace(expandButton(page, 'customer'));
    await expectCollapsed(page, 'customer');
    expect(await scrollY(page)).toBe(0);

    const tab404 = page.getByRole('tab', { name: '404' });
    await clickInPlace(tab404);
    await expect(tab404).toHaveAttribute('aria-selected', 'true');
    expect(await scrollY(page)).toBe(0);
  });

  test("a link to a field of a variant that isn't selected doesn't scroll, also not after the reader shows it", async ({
    page,
  }) => {
    // iban is a field of Bank transfer, and Card is selected.
    await page.goto(`${CREATE_ORDER}#payment.iban`);
    await expectExpanded(page, 'payment');
    await expect(field(page, 'payment.iban')).toHaveCount(0);
    expect(await scrollY(page)).toBe(0);

    const bankTransfer = page.getByRole('tab', { name: 'Bank transfer' });
    await clickInPlace(bankTransfer);
    await expect(bankTransfer).toHaveAttribute('aria-selected', 'true');
    await expect(field(page, 'payment.iban')).toBeVisible();
    const before = await scrollY(page);

    await clickInPlace(expandButton(page, 'payment.accountHolder'));
    await expectExpanded(page, 'payment.accountHolder');
    expect(await scrollY(page)).toBe(before);
  });

  test("a link to a field the operation doesn't have leaves the page at the top, also after the reader expands fields", async ({
    page,
  }) => {
    // The link opens customer, the parent it names.
    await page.goto(`${CREATE_ORDER}#customer.nothing`);
    await expectExpanded(page, 'customer');
    expect(await scrollY(page)).toBe(0);

    await clickInPlace(expandButton(page, 'customer'));
    await expectCollapsed(page, 'customer');
    expect(await scrollY(page)).toBe(0);

    await clickInPlace(expandButton(page, 'customer'));
    await expectExpanded(page, 'customer');
    expect(await scrollY(page)).toBe(0);

    await clickInPlace(expandButton(page, 'items'));
    await expectExpanded(page, 'items');
    expect(await scrollY(page)).toBe(0);
  });
});
