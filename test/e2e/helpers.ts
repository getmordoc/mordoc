/*
 * What the browser tests of every example site share: the `test` to use, the
 * theme of the project, and how to find and check Mordoc's components.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test as base, expect, type Locator, type Page } from '@playwright/test';

export { expect };

export type Theme = 'light' | 'dark';

export const test = base.extend<{ failOnPageErrors: undefined }>({
  // A component that throws in the browser is broken, even when its HTML,
  // which was rendered at build time, still looks right.
  failOnPageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on('pageerror', (error) => errors.push(error));
      await use(undefined);
      expect(errors, 'JavaScript errors on the page').toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * Makes the page hydrate after its `load` event, as on a slow machine:
 * React schedules its work with `MessagePort` messages, and each message the
 * page sends before `load` arrives 1 second late. Call it before the page
 * opens. `page.goto` returns at `load`, so a test that acts before React has
 * added its listeners then fails on every run.
 */
export async function delayHydration(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const post = MessagePort.prototype.postMessage;
    let loaded = false;
    addEventListener('load', () => {
      loaded = true;
    });
    MessagePort.prototype.postMessage = function (
      this: MessagePort,
      ...args: Parameters<typeof post>
    ) {
      if (loaded) return post.apply(this, args);
      setTimeout(() => post.apply(this, args), 1000);
    } as typeof post;
  });
}

/**
 * Opens the search with Ctrl+K, or Cmd+K on macOS, and gives its dialog.
 * The page adds its listener for the key only once React has hydrated, which
 * can be after `page.goto` returns, so the key is pressed again until the
 * search shows. A second press doesn't close an open search.
 */
export async function openSearch(page: Page): Promise<Locator> {
  const search = page.getByRole('dialog', { name: 'Search' });
  await expect(async () => {
    await page.keyboard.press('ControlOrMeta+k');
    await expect(search.getByRole('combobox', { name: 'Search' })).toBeVisible({ timeout: 500 });
  }).toPass();
  return search;
}

/** The theme the project stores before each page loads. */
export function projectTheme(): Theme {
  return test.info().project.name === 'dark' ? 'dark' : 'light';
}

/** Checks the theme of the page: Mordoc marks the dark theme with the `dark` class on `<html>`. */
export async function expectTheme(page: Page, theme: Theme): Promise<void> {
  const html = page.locator('html');
  if (theme === 'dark') await expect(html).toHaveClass(/\bdark\b/);
  else await expect(html).not.toHaveClass(/\bdark\b/);
}

/** Opens a page, checks that it has the theme of the project, and returns its content. */
export async function openPage(page: Page, path: string): Promise<Locator> {
  await page.goto(path);
  await expectTheme(page, projectTheme());
  return page.locator('article').first();
}

/** An accordion, found by its title. */
export function accordion(scope: Locator, title: string): Locator {
  return scope.getByRole('group').filter({ hasText: title });
}

/** A code block with its language and copy button, found by part of its code. */
export function codeBlock(scope: Locator, code: string): Locator {
  // The innermost element around both the code and its copy button.
  return scope
    .locator('div')
    .filter({ has: scope.page().locator('code', { hasText: code }) })
    .last();
}

/** Checks that each text is shown as a whole element, such as a title or a paragraph. */
export async function expectTexts(scope: Locator, texts: string[]): Promise<void> {
  for (const text of texts) {
    await expect(scope.getByText(text, { exact: true }).first()).toBeVisible();
  }
}

/** Checks that a link is shown and where it leads. */
export async function expectLink(
  scope: Locator,
  name: string | RegExp,
  href: string,
): Promise<Locator> {
  const link = scope.getByRole('link', { name, exact: typeof name === 'string' });
  await expect(link).toHaveAttribute('href', href);
  return link;
}

/** Checks that an image is visible and its file has loaded. */
export async function expectImageShown(image: Locator): Promise<void> {
  await image.scrollIntoViewIfNeeded();
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
}

/** Checks the text on the clipboard; the projects grant the clipboard permissions. */
export async function expectClipboard(page: Page, text: string | RegExp): Promise<void> {
  const read = () => page.evaluate(() => navigator.clipboard.readText());
  if (typeof text === 'string') await expect.poll(read).toBe(text);
  else await expect.poll(read).toMatch(text);
}
