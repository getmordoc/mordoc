/*
 * Tests of the table of contents on the components example site: when its
 * entries are taller than its box, the box scrolls to keep the marked entry
 * in sight, but not while a click scrolls the article.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Locator, Page } from '@playwright/test';
import { test, expect, openPage, scrollY } from './helpers.ts';

// The site is `examples/components`, which `playwright.config.ts` builds and
// serves. In a window 380 pixels tall, the 14 entries of the code page's
// table of contents are taller than their box, and the page goes on far
// enough after its headings that each of them can be marked.

const PAGE = '/guide/code';

/** The table of contents and the box it scrolls in. */
function tableOfContents(page: Page) {
  const nav = page.getByRole('navigation', { name: 'On this page' });
  return { nav, box: page.locator('aside', { has: nav }) };
}

/** What the reader sees of the table of contents when the marking has moved. */
interface Marking {
  entry: string;
  insideBox: boolean;
  boxScrollTop: number;
  articleScrollY: number;
}

/**
 * Scrolls the article down (1) or up (-1) the way a reader's smooth scroll
 * does: 30 pixels a frame, so that every heading passes the narrow band where
 * it is marked. Each time the marking moves, waits until the box stops
 * scrolling, and notes what the reader sees. Stops at the end of the article,
 * or once `stopAt` is marked. It all runs in the page, because a round trip to
 * the test for each of the article's 130 steps takes most of a minute.
 */
function scrollArticle(page: Page, direction: 1 | -1, stopAt?: string): Promise<Marking[]> {
  return page.evaluate(
    async ({ direction, stopAt }) => {
      const nav = document.querySelector('nav[aria-label="On this page"]') as HTMLElement;
      const box = nav.parentElement as HTMLElement;
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      // The marked entry is the one link whose color differs from the others,
      // as the reader sees it.
      const markedLink = () => {
        const links = [...nav.querySelectorAll('a')];
        const colors = links.map((link) => getComputedStyle(link).color);
        const marked = links.filter((_, i) => colors.filter((c) => c === colors[i]).length === 1);
        return marked.length === 1 ? marked[0] : null;
      };
      // A scroll can end a fraction of a pixel past the box's edge.
      const inside = (link: HTMLElement) => {
        const l = link.getBoundingClientRect();
        const b = box.getBoundingClientRect();
        return l.top >= b.top - 1 && l.bottom <= b.bottom + 1;
      };
      const boxSettled = async () => {
        for (let still = 0, last = box.scrollTop; still < 10; ) {
          await frame();
          still = box.scrollTop === last ? still + 1 : 0;
          last = box.scrollTop;
        }
      };
      const end = () =>
        direction > 0
          ? window.scrollY >= document.documentElement.scrollHeight - window.innerHeight
          : window.scrollY <= 0;

      const markings: Marking[] = [];
      let last = markedLink()?.textContent ?? null;
      while (true) {
        const atEnd = end();
        if (!atEnd) window.scrollBy(0, direction * 30);
        // The marking moves once the observer and React have run.
        await frame();
        await frame();
        const link = markedLink();
        const entry = link?.textContent ?? null;
        if (link && entry && entry !== last) {
          await boxSettled();
          markings.push({
            entry,
            insideBox: inside(link),
            boxScrollTop: box.scrollTop,
            articleScrollY: window.scrollY,
          });
          last = entry;
          if (entry === stopAt) break;
        }
        if (atEnd) break;
      }
      return markings;
    },
    { direction, stopAt },
  );
}

/** How far the box is scrolled down, in pixels. */
const boxScrollTop = (box: Locator) => box.evaluate((element) => element.scrollTop);

/** Scrolls the box to its end, as a reader does by hand, and gives how far it is scrolled. */
const scrollBoxToEnd = (box: Locator) =>
  box.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    return element.scrollTop;
  });

/**
 * Waits until the box, or the article when no box is given, has stood still
 * for 10 frames in a row: its smooth scroll has ended, or it never started.
 * `scrollArticle` waits the same way in the page itself.
 */
async function waitUntilStill(page: Page, box?: Locator): Promise<void> {
  const target = box ? await box.elementHandle() : null;
  await page.evaluate(
    (element) =>
      new Promise<void>((resolve) => {
        const position = () => (element ? element.scrollTop : window.scrollY);
        let still = 0;
        let last = position();
        const check = () => {
          still = position() === last ? still + 1 : 0;
          last = position();
          if (still >= 10) resolve();
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }),
    target,
  );
}

/** The text of the entry that looks marked: the one link whose color differs from the others. */
function markedEntry(nav: Locator): Promise<string | null> {
  return nav.getByRole('link').evaluateAll((links) => {
    const colors = links.map((link) => getComputedStyle(link).color);
    const marked = links.filter((_, i) => colors.filter((c) => c === colors[i]).length === 1);
    return marked.length === 1 ? marked[0].textContent : null;
  });
}

test.describe('the table of contents follows the marked heading', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 380 });
    await openPage(page, PAGE);
    const { nav, box } = tableOfContents(page);
    await expect(nav.getByRole('link', { name: 'TSX' })).toBeAttached();
    // The tests need a table of contents that doesn't fit in its box.
    expect(await box.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  });

  test('scrolling down the article keeps the marked entry inside the box', async ({ page }) => {
    const markings = await scrollArticle(page, 1);

    // Headings far below the box's first view are marked on the way. Not
    // every heading is: in a window this short, the band where a heading is
    // marked is so narrow that a scroll can pass a heading without marking it.
    const entries = markings.map((m) => m.entry);
    expect(entries).toContain('Shown as written');
    expect(entries.at(-1)).toBe('TSX');
    for (const marking of markings)
      expect(marking, marking.entry).toMatchObject({ insideBox: true });
  });

  test('scrolling back up the article keeps the marked entry inside the box', async ({ page }) => {
    await scrollArticle(page, 1);
    const markings = await scrollArticle(page, -1);

    expect(markings.at(-1)?.entry).toBe('JavaScript');
    for (const marking of markings)
      expect(marking, marking.entry).toMatchObject({ insideBox: true });
    // The first entry shows the box's top, with the title above it.
    expect(markings.at(-1)?.boxScrollTop).toBe(0);
  });

  test('marking an entry already inside the box leaves the box where it is', async ({ page }) => {
    const markings = await scrollArticle(page, 1, 'TypeScript');

    expect(markings.at(-1)).toMatchObject({
      entry: 'TypeScript',
      insideBox: true,
      boxScrollTop: 0,
    });
  });

  test('the box scrolls to the marked entry without moving the article', async ({ page }) => {
    const { box } = tableOfContents(page);
    const markings = await scrollArticle(page, 1, 'Shown as written');
    const marking = markings.at(-1);

    expect(marking).toMatchObject({ entry: 'Shown as written', insideBox: true });
    expect(marking?.boxScrollTop).toBeGreaterThan(0);
    // The article is where the scroll put it: the box's scroll didn't move it.
    expect(await scrollY(page)).toBe(marking?.articleScrollY);
    expect(await boxScrollTop(box)).toBe(marking?.boxScrollTop);
  });

  test('a box scrolled by hand stays until another heading is marked', async ({ page }) => {
    const { box } = tableOfContents(page);
    const end = await scrollBoxToEnd(box);
    await waitUntilStill(page, box);
    expect(await boxScrollTop(box)).toBe(end);

    // "JavaScript" is above the box scrolled to its end, so marking it brings it back in sight.
    const markings = await scrollArticle(page, 1, 'JavaScript');

    expect(markings.at(-1)).toMatchObject({ entry: 'JavaScript', insideBox: true });
    expect(markings.at(-1)?.boxScrollTop).toBeLessThan(end);
  });

  test('a click on an entry leaves the box still while the article scrolls to its heading', async ({
    page,
  }) => {
    const { nav, box } = tableOfContents(page);
    const end = await scrollBoxToEnd(box);
    const link = nav.getByRole('link', { name: 'Shown as written' });
    const placeBefore = (await link.boundingBox())?.y;

    // The box's place on every frame from the click until the article stops.
    await box.evaluate((element) => {
      const samples: number[] = [];
      (window as unknown as { tocSamples: number[] }).tocSamples = samples;
      const sample = () => {
        samples.push(element.scrollTop);
        requestAnimationFrame(sample);
      };
      sample();
    });
    await link.click();
    await expect(page).toHaveURL(/#shown-as-written$/);
    await expect.poll(() => markedEntry(nav)).toBe('Shown as written');
    await waitUntilStill(page);

    const samples = await page.evaluate(
      () => (window as unknown as { tocSamples: number[] }).tocSamples,
    );
    expect(new Set(samples)).toEqual(new Set([end]));
    expect((await link.boundingBox())?.y).toBe(placeBefore);
  });
});
