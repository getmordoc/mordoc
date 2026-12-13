/*
 * What the browser tests of every example site share: the `test` to use, the
 * theme of a page, and how to find and check Mordoc's components.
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
 * Opens the search with Ctrl+K, or Cmd+K on macOS, and gives its dialog.
 * The page adds its listener for the key only once React has hydrated, which
 * can be after `page.goto` returns, so the key is pressed every 100 ms until
 * the search shows. When it never shows, the test's time limit ends the loop.
 */
export async function openSearch(page: Page): Promise<Locator> {
  const search = page.getByRole('dialog', { name: 'Search' });
  const field = search.getByRole('combobox', { name: 'Search' });
  while (!(await field.isVisible())) {
    await page.keyboard.press('ControlOrMeta+k');
    await page.waitForTimeout(100);
  }
  return search;
}

/** Checks the theme of the page: Mordoc marks the dark theme with the `dark` class on `<html>`. */
export async function expectTheme(page: Page, theme: Theme): Promise<void> {
  const html = page.locator('html');
  if (theme === 'dark') await expect(html).toHaveClass(/\bdark\b/);
  else await expect(html).not.toHaveClass(/\bdark\b/);
}

/** Opens a page, checks that it has the light theme, and returns its content. */
export async function openPage(page: Page, path: string): Promise<Locator> {
  await page.goto(path);
  await expectTheme(page, 'light');
  return page.locator('article').first();
}

/**
 * Opens a page in a theme, which is stored before the page loads, as Mordoc's
 * theme switch does, checks that the page has it, and returns its content.
 */
export async function openPageInTheme(page: Page, path: string, theme: Theme): Promise<Locator> {
  await page.addInitScript((name) => localStorage.setItem('mordoc-theme', name), theme);
  await page.goto(path);
  await expectTheme(page, theme);
  return page.locator('article').first();
}

/**
 * The background color of each visible text on the page, cut to 40
 * characters, by where its element is in the page, such as
 * `body>div:nth-child(1)>header:nth-child(2)>a:nth-child(1)`, so the same text
 * can be found on the page in another theme. The background color is the one
 * of the nearest element behind the text that has one. A text over a
 * background image has none, because the image is its background.
 */
export function textBackgrounds(
  page: Page,
): Promise<Record<string, { text: string; background: string | null }>> {
  return page.evaluate(() => {
    const NO_COLOR = 'rgba(0, 0, 0, 0)';
    const backgroundOf = (element: Element): string | null => {
      for (let el: Element | null = element; el; el = el.parentElement) {
        const style = getComputedStyle(el);
        if (style.backgroundImage !== 'none') return null;
        if (style.backgroundColor !== NO_COLOR) return style.backgroundColor;
      }
      return NO_COLOR;
    };
    const placeOf = (element: Element): string => {
      const steps: string[] = [];
      for (let el: Element | null = element; el && el !== document.body; el = el.parentElement) {
        const index = el.parentElement ? [...el.parentElement.children].indexOf(el) + 1 : 1;
        steps.unshift(`${el.tagName.toLowerCase()}:nth-child(${index})`);
      }
      return ['body', ...steps].join('>');
    };

    const backgrounds: Record<string, { text: string; background: string | null }> = {};
    for (const element of document.body.querySelectorAll('*')) {
      const ownText = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      const box = element.getBoundingClientRect();
      if (!ownText || !box.width || !box.height) continue;
      if (getComputedStyle(element).visibility === 'hidden') continue;
      backgrounds[placeOf(element)] = {
        text: ownText.slice(0, 40),
        background: backgroundOf(element),
      };
    }
    return backgrounds;
  });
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
