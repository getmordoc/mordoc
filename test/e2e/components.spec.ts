/*
 * Browser tests for the components example site: every component, the
 * navigation, the fonts and colors.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Locator, Page } from '@playwright/test';
import {
  test,
  expect,
  openPage,
  projectTheme,
  expectTheme,
  accordion,
  codeBlock,
  expectTexts,
  expectLink,
  expectImageShown,
  expectClipboard,
  type Theme,
} from './helpers.ts';

// The site is `examples/components`, which `playwright.config.ts` builds and
// serves. Every test runs in the `light` and the `dark` project, which store
// the reader's theme before the page loads.

const ROUTE_MAP = 'A route with four stops, from A to D';
const VOLCANO = 'A volcano at the end of the route';
const ROUTE_MAP_FROM_VARIABLE = 'A route with four stops, from a variable';
const CLIP = 'Smoke rising from a glowing volcano';

/** Checks that one sidebar link is the current page, and that only that link looks like it. */
async function expectOnlyMarked(links: Locator, name: string): Promise<void> {
  const marked = () =>
    links.evaluateAll((all) => {
      const current = all.filter((link) => link.getAttribute('aria-current') === 'page');
      const activeColor = current[0] && getComputedStyle(current[0]).color;
      const active = all.filter((link) => getComputedStyle(link).color === activeColor);
      const names = (found: Element[]) => found.map((link) => link.textContent);
      return { current: names(current), active: names(active) };
    });
  await expect.poll(marked).toEqual({ current: [name], active: [name] });
}

test.describe('pages', () => {
  test('home page shows the heroes, sections, card grid, buttons and diagram', async ({ page }) => {
    const content = await openPage(page, '/');

    await expect(
      content.getByRole('heading', { level: 1, name: 'Every component, one journey.' }),
    ).toBeVisible();
    await expect(
      content.getByRole('heading', { level: 1, name: 'A hero with an image' }),
    ).toBeVisible();
    await expect(
      content.getByRole('heading', { level: 2, name: 'What is on this site' }),
    ).toBeVisible();
    await expect(
      content.getByRole('heading', { level: 2, name: 'A section with a background image' }),
    ).toBeVisible();
    await expectTexts(content, ['A section can also have no title.']);
    await expectLink(content, 'Read the guide', '/guide');
    await expectLink(content, 'See the media', '/media');
    await expectLink(content, 'See cards', '/guide/cards');
    await expectLink(content, /^Callouts/, '/guide/callouts');
    await expectLink(content, /^New Cards/, '/guide/cards');
    await expectLink(content, /^Media/, '/media');
    await expect(content.getByRole('figure').getByRole('img')).toContainText('Plan a journey');
  });

  test('callouts page shows each callout type with and without a title', async ({ page }) => {
    const content = await openPage(page, '/guide/callouts');

    await expectTexts(content, [
      'Note',
      'Tip',
      'Warning',
      'Danger',
      'Before you leave',
      'The guide saves your route every evening.',
      'Never climb the volcano without a guide.',
      'A callout without a type is a note.',
      'A danger without a title.',
      'Pack food for the road.',
    ]);
    await expect(codeBlock(content, 'journey plan stop-a stop-d')).toBeVisible();
    await expect(content.getByRole('blockquote')).toContainText(
      'Every journey starts at your own front door.',
    );
  });

  test('cards page shows plain, icon, image, linked and tagged cards', async ({ page }) => {
    const content = await openPage(page, '/guide/cards');

    await expectTexts(content, [
      'Plain card',
      'Icon card',
      'Image card',
      'Stop A',
      'Stop B',
      'Stop C',
      'Stop D',
    ]);
    await expectLink(content, /^Linked card/, '/guide/buttons');
    const taggedCard = await expectLink(content, /Card with a tag/, '/guide/columns');
    await expect(taggedCard).toContainText('Beta');
  });

  test('buttons page shows primary, secondary and external buttons', async ({ page }) => {
    const content = await openPage(page, '/guide/buttons');

    await expectLink(content, 'Primary button', '/guide');
    await expectLink(content, 'Secondary button', '/guide');
    await expectLink(content, 'Button to another site', 'https://www.mordoc.dev');
  });

  test('accordions page shows single and grouped accordions', async ({ page }) => {
    const content = await openPage(page, '/guide/accordions');

    await expect(accordion(content, 'What is this site?')).not.toHaveAttribute('open');
    const openOnLoad = accordion(content, 'Open when the page loads');
    await expect(openOnLoad).toHaveAttribute('open');
    await expectTexts(openOnLoad, ['This accordion starts open.']);
    for (const title of ['First stop', 'Second stop', 'Third stop']) {
      await expect(accordion(content, title)).toBeVisible();
    }
  });

  test('columns page shows columns with and without a divider', async ({ page }) => {
    const content = await openPage(page, '/guide/columns');

    for (const title of ['Before', 'After', 'Left', 'Middle', 'Right']) {
      await expect(content.getByRole('heading', { level: 3, name: title })).toBeVisible();
    }
    await expectTexts(content, ['The guide shows the whole route.', 'Volcanoes']);
  });

  test('headings and tables page shows every heading level and a table', async ({ page }) => {
    const content = await openPage(page, '/guide/text');

    for (const [level, name] of [
      [2, 'second'],
      [3, 'third'],
      [4, 'fourth'],
      [5, 'fifth'],
      [6, 'sixth'],
    ] as const) {
      await expect(
        content.getByRole('heading', { level, name: `A ${name}-level heading` }),
      ).toBeVisible();
    }
    await expect(content.locator('h2#custom-id')).toContainText('A heading with its own ID');
    await expectLink(content, 'this link', '#custom-id');
    const table = content.getByRole('table');
    await expect(table.getByRole('columnheader')).toHaveText([
      'Stop',
      'Days on foot',
      'Distance from stop A',
    ]);
    await expect(table.getByRole('row', { name: 'Stop D 120 2,200 km' })).toBeVisible();
  });

  test('links page shows Markdown links, link tags and variables', async ({ page }) => {
    const content = await openPage(page, '/guide/links');

    await expectLink(content, 'Callouts', '/guide/callouts');
    await expectLink(content, 'Mordoc on GitHub', 'https://github.com/getmordoc/mordoc');
    await expectLink(content, 'Variables', '#variables');
    await expectLink(content, 'Buttons, with a title', '/guide/buttons');
    await expectTexts(content, [
      "Variables come from the site's settings. This product is called Components, and its support address is help@components.example.",
    ]);
  });

  test('code page shows highlighted code blocks with variables filled in', async ({ page }) => {
    const content = await openPage(page, '/guide/code');

    await expectTexts(content, ['Js', 'Ts', 'Bash', 'Json', 'Yaml', 'Markdown']);
    // Highlighting wraps the parts of the code in their own elements.
    await expect(codeBlock(content, 'const stops').locator('.token').first()).toBeVisible();
    for (const code of [
      'Plain text, with no highlighting.',
      "baseUrl: 'https://api.components.example'",
      'npm install @components/journey@2.4.0',
      '{% $exampleSdkVersion %}',
    ]) {
      await expect(codeBlock(content, code)).toBeVisible();
    }
  });

  test('images page shows Markdown images and image tags', async ({ page }) => {
    const content = await openPage(page, '/media/images');

    for (const name of [ROUTE_MAP, VOLCANO, ROUTE_MAP_FROM_VARIABLE, 'eye icon']) {
      await expectImageShown(content.getByRole('img', { name }));
    }
    const imageLink = await expectLink(content, 'Guide', '/guide');
    await expectImageShown(imageLink.getByRole('img', { name: 'Guide' }));
  });

  test('advanced images page shows images with and without a caption', async ({ page }) => {
    const content = await openPage(page, '/media/advanced-images');

    const withCaption = content.getByRole('figure', {
      name: 'The journey in four stops',
      exact: true,
    });
    await expectImageShown(withCaption.getByRole('img', { name: ROUTE_MAP }));
    await expectImageShown(content.getByRole('img', { name: VOLCANO }));
    const fromVariable = content.getByRole('figure', {
      name: 'The journey in four stops, from a variable',
    });
    await expectImageShown(fromVariable.getByRole('img', { name: ROUTE_MAP_FROM_VARIABLE }));
  });

  test('video page shows clips and video embeds', async ({ page }) => {
    const content = await openPage(page, '/media/video');

    await expect(
      content
        .getByRole('figure', { name: 'The volcano' })
        .getByRole('button', { name: `Play: ${CLIP}` }),
    ).toBeVisible();
    await expect(content.getByRole('button', { name: `Play: ${CLIP}` })).toHaveCount(2);
    for (const name of [
      'Big Buck Bunny (Blender Foundation, CC BY 3.0)',
      'The same video in 4:3',
    ]) {
      const iframe = content.getByRole('figure', { name }).locator('iframe');
      await iframe.scrollIntoViewIfNeeded();
      await expect(iframe).toHaveAttribute('src', 'https://www.youtube.com/embed/aqz-KE-bpKQ');
      // The embedded player loads from YouTube itself; the video is not played.
      await expect(iframe.contentFrame().locator('body')).not.toBeEmpty();
    }
    await expectLink(
      content,
      'Open: A video from an unknown service',
      'https://video.example.com/watch/volcano',
    );
  });

  test('diagrams page shows a sequence diagram', async ({ page }) => {
    const content = await openPage(page, '/media/diagrams');

    const diagram = content.getByRole('figure').getByRole('img');
    for (const text of [
      'Traveller',
      'Travel guide',
      'Watchtower',
      'Map',
      'Plan a journey',
      'The pass is open',
    ]) {
      await expect(diagram).toContainText(text);
    }
    await expect(diagram).not.toContainText('Comments start with a hash');
  });
});

test.describe('interactions', () => {
  test('an accordion opens and closes', async ({ page }) => {
    const content = await openPage(page, '/guide/accordions');
    const single = accordion(content, 'What is this site?');

    await single.getByText('What is this site?').click();
    await expect(single).toHaveAttribute('open');
    await single.getByText('What is this site?').click();
    await expect(single).not.toHaveAttribute('open');
  });

  test('opening an accordion in a group closes the others', async ({ page }) => {
    const content = await openPage(page, '/guide/accordions');
    const first = accordion(content, 'First stop');
    const second = accordion(content, 'Second stop');

    await first.getByText('First stop').click();
    await expect(first).toHaveAttribute('open');
    await second.getByText('Second stop').click();
    await expect(second).toHaveAttribute('open');
    await expect(first).not.toHaveAttribute('open');
  });

  test('an advanced image opens larger and closes', async ({ page }) => {
    const content = await openPage(page, '/media/advanced-images');
    const image = content.getByRole('button', { name: ROUTE_MAP });
    const preview = page.getByRole('dialog', { name: ROUTE_MAP });

    await image.click();
    await expectImageShown(preview.getByRole('img', { name: ROUTE_MAP }));
    await page.getByRole('button', { name: 'Close image preview' }).click();
    await expect(preview).toBeHidden();

    // Escape closes it too.
    await image.click();
    await expect(preview).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();
  });

  test('a diagram opens larger, zooms and closes', async ({ page }) => {
    const content = await openPage(page, '/media/diagrams');
    const preview = page.getByRole('dialog', { name: 'Diagram preview' });

    await content.getByRole('figure').click();
    await expect(preview).toContainText('Plan a journey');
    await expect(preview).toContainText('100%');
    await preview.getByRole('button', { name: 'Zoom in' }).click();
    await expect(preview).not.toContainText('100%');
    await preview.getByRole('button', { name: 'Zoom out' }).click();
    await expect(preview).toContainText('100%');
    await preview.getByRole('button', { name: 'Close diagram preview' }).click();
    await expect(preview).toBeHidden();
  });

  test('a clip plays and pauses', async ({ page }) => {
    const content = await openPage(page, '/media/video');
    const clip = content.getByRole('figure', { name: 'The volcano' });
    const video = clip.locator('video');

    await clip.getByRole('button', { name: `Play: ${CLIP}` }).click();
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0))
      .toBe(true);
    await clip.getByRole('button', { name: `Pause: ${CLIP}` }).click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  });

  test('a code block copies its code', async ({ page }) => {
    const content = await openPage(page, '/guide/code');

    await codeBlock(content, 'npm install @components/journey')
      .getByRole('button', { name: 'Copy code' })
      .click();
    await expectClipboard(page, 'npm install @components/journey@2.4.0');
  });

  test('a heading copies its link', async ({ page }) => {
    const content = await openPage(page, '/guide/text');

    await content
      .getByRole('heading', { name: 'A table' })
      .getByRole('link', { name: 'Copy link to this section' })
      .click();
    await expect(page).toHaveURL(/\/guide\/text#a-table$/);
    await expectClipboard(page, /\/guide\/text#a-table$/);
  });

  test('the table of contents jumps to a heading', async ({ page }) => {
    await openPage(page, '/guide/text');

    await page
      .getByRole('navigation', { name: 'On this page' })
      .getByRole('link', { name: 'A table' })
      .click();
    await expect(page).toHaveURL(/#a-table$/);
    await expect(page.getByRole('heading', { name: 'A table' })).toBeInViewport();
  });

  // Some hosts open a page at its address with a slash at the end.
  for (const address of ['/guide/callouts', '/guide/callouts/']) {
    test(`the sidebar marks only the current page after opening ${address}`, async ({ page }) => {
      const messages: string[] = [];
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) messages.push(message.text());
      });
      const links = page.getByRole('navigation', { name: 'Side navigation' }).getByRole('link');

      await openPage(page, address);
      await expectOnlyMarked(links, 'Callouts');
      await links.getByText('Cards', { exact: true }).click();
      await expect(page).toHaveURL('/guide/cards');
      await expectOnlyMarked(links, 'Cards');
      expect(messages, 'messages in the browser console').toEqual([]);
    });
  }

  test('the mobile menu closes when the window becomes wide', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await openPage(page, '/guide/code');
    const body = page.locator('body');

    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
    await expect(body).toHaveCSS('position', 'fixed');

    // Past the breakpoint the menu button is hidden, so include hidden elements.
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(
      page.getByRole('button', { name: 'Open menu', includeHidden: true }),
    ).toHaveAttribute('aria-expanded', 'false');
    await expect(body).not.toHaveCSS('position', 'fixed');
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test('the theme switches between light and dark', async ({ page }) => {
    await openPage(page, '/');
    const start = projectTheme();
    const other: Theme = start === 'dark' ? 'light' : 'dark';

    await page.getByRole('button', { name: `Switch to ${other} mode` }).click();
    await expectTheme(page, other);
    await page.getByRole('button', { name: `Switch to ${start} mode` }).click();
    await expectTheme(page, start);
  });
});

/** Checks that a button shows (`1`) or is hidden (`0`), while its fade may still run. */
async function expectOpacity(button: Locator, opacity: '0' | '1'): Promise<void> {
  await expect(button).toHaveCSS('opacity', opacity);
}

test.describe('clip controls', () => {
  // The pause button hides 2 seconds after the mouse stops. The page's clock
  // is fake and stands still, so the tests move it ahead instead of waiting.

  interface Clip {
    video: Locator;
    play: Locator;
    pause: Locator;
  }

  /** Opens the video page with a stopped fake clock, and returns the volcano clip. */
  async function openClip(page: Page): Promise<Clip> {
    const start = new Date('2026-01-01T00:00:00Z');
    await page.clock.install({ time: start });
    const content = await openPage(page, '/media/video');
    // The clock runs until it pauses, so it pauses at a time that page
    // loading never reaches.
    await page.clock.pauseAt(new Date(start.getTime() + 60_000));
    const clip = content.getByRole('figure', { name: 'The volcano' });
    return {
      video: clip.locator('video'),
      play: clip.getByRole('button', { name: `Play: ${CLIP}` }),
      pause: clip.getByRole('button', { name: `Pause: ${CLIP}` }),
    };
  }

  /** Opens the volcano clip as `openClip` does, and plays it with a click on its button. */
  async function playClip(page: Page): Promise<Clip> {
    const clip = await openClip(page);
    await clip.play.click();
    // The button is named Pause only once the page has handled the play
    // event: a mouse that leaves before that wouldn't hide the button.
    await expect(clip.pause).toBeVisible();
    await expectPlaying(clip.video, true);
    return clip;
  }

  async function expectPlaying(video: Locator, playing: boolean): Promise<void> {
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused)).toBe(playing);
  }

  /** Moves the mouse over the video, to a point away from its button. */
  async function moveOverVideo(page: Page, video: Locator, offset = 0): Promise<void> {
    const box = await video.boundingBox();
    if (!box) throw new Error('The video has no size');
    await page.mouse.move(box.x + box.width * 0.2 + offset, box.y + box.height * 0.2);
  }

  test('a playing clip hides its pause button when the mouse leaves the clip', async ({ page }) => {
    const { video, pause } = await playClip(page);
    await moveOverVideo(page, video);
    await expectOpacity(pause, '1');

    await page.mouse.move(5, 5);
    await expectOpacity(pause, '0');
  });

  test('a playing clip hides its pause button 2 seconds after the mouse stops', async ({
    page,
  }) => {
    const { video, pause } = await playClip(page);
    await moveOverVideo(page, video);

    await page.clock.runFor(1900);
    await expectOpacity(pause, '1');
    await page.clock.runFor(100);
    await expectOpacity(pause, '0');
  });

  test('moving the mouse over a playing clip shows its pause button and restarts the 2 seconds', async ({
    page,
  }) => {
    const { video, pause } = await playClip(page);
    await moveOverVideo(page, video);
    await page.clock.runFor(2000);
    await expectOpacity(pause, '0');

    await moveOverVideo(page, video, 10);
    await expectOpacity(pause, '1');
    await page.clock.runFor(1900);
    await expectOpacity(pause, '1');
    await page.clock.runFor(100);
    await expectOpacity(pause, '0');
  });

  test('the pause button stays while the mouse rests on it', async ({ page }) => {
    const { pause } = await playClip(page);
    await pause.hover();

    await page.clock.runFor(3000);
    await expectOpacity(pause, '1');
  });

  test('a paused clip shows its play button', async ({ page }) => {
    const { video, play, pause } = await openClip(page);
    await expectOpacity(play, '1');

    await play.click();
    await expectPlaying(video, true);
    await moveOverVideo(page, video);
    await page.clock.runFor(2000);
    await expectOpacity(pause, '0');
    await video.click({ position: { x: 20, y: 20 } });
    await expectPlaying(video, false);

    await expectOpacity(play, '1');
    await page.clock.runFor(3000);
    await expectOpacity(play, '1');
  });

  test('the hidden pause button shows while it has keyboard focus', async ({ page }) => {
    const { video, pause } = await playClip(page);
    await page.mouse.move(5, 5);
    await expectOpacity(pause, '0');

    // The button has focus from the click on Play, which :focus-visible
    // leaves out. After a key press, the browser shows the next focus as
    // keyboard focus, as when the reader tabs to the button.
    await pause.blur();
    await page.keyboard.press('Shift');
    await pause.focus();
    await expect(pause).toBeFocused();
    await expectOpacity(pause, '1');

    await page.keyboard.press('Enter');
    await expectPlaying(video, false);
  });

  test('a pause button focused by a mouse click still hides', async ({ page }) => {
    const { pause } = await playClip(page);
    await expect(pause).toBeFocused();

    await page.mouse.move(5, 5);
    await expectOpacity(pause, '0');
  });

  test('clicking a playing clip with a hidden pause button pauses it', async ({ page }) => {
    const { video, play, pause } = await playClip(page);
    await page.mouse.move(5, 5);
    await expectOpacity(pause, '0');

    // A point of the video away from the button, which a click on the
    // middle would hit.
    await video.click({ position: { x: 20, y: 20 } });
    await expectPlaying(video, false);
    await expectOpacity(play, '1');
  });
});

/** Gives a CSS property of an element as the browser computes it. */
function computed(element: Locator, property: string): Promise<string> {
  return element.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property);
}

/** Gives a light-mode or a dark-mode value, for the theme of the project. */
function byTheme<T>(light: T, dark: T): T {
  return projectTheme() === 'dark' ? dark : light;
}

test.describe('font sizes and colors', () => {
  test('the page title and the headings get smaller from h1 to h6', async ({ page }) => {
    const content = await openPage(page, '/guide/text');

    await expect.poll(() => computed(content.locator('h1').first(), 'font-size')).toBe('34px');
    for (const [level, name, size] of [
      [2, 'second', '26px'],
      [3, 'third', '22px'],
      [4, 'fourth', '19px'],
      [5, 'fifth', '17px'],
      [6, 'sixth', '16px'],
    ] as const) {
      const heading = content.getByRole('heading', { level, name: `A ${name}-level heading` });
      expect(await computed(heading, 'font-size'), `h${level}`).toBe(size);
    }
  });

  test('the side navigation shows pages in regular weight, and a top page in line with a category title', async ({
    page,
  }) => {
    await openPage(page, '/guide/callouts');
    const sidenav = page.getByRole('navigation', { name: 'Side navigation' });
    const current = sidenav.getByRole('link', { name: 'Callouts' });
    const other = sidenav.getByRole('link', { name: 'Cards' });
    const topPage = sidenav.getByRole('link', { name: 'Overview' });
    const category = sidenav.getByRole('button', { name: 'Components' });

    expect(await computed(other, 'font-weight')).toBe('400');
    expect(await computed(current, 'font-weight')).toBe('600');
    // In dark mode the accent is mixed with white, so only light mode has the accent itself.
    if (projectTheme() === 'light') {
      expect(await computed(current, 'color')).toBe('rgb(216, 67, 21)');
    }

    /** Where the text of a row starts: its left side and its padding. */
    const textStart = (row: Locator) =>
      row.evaluate(
        (el) =>
          el.getBoundingClientRect().left + Number.parseFloat(getComputedStyle(el).paddingLeft),
      );
    expect(await textStart(topPage)).toBe(await textStart(category));
  });

  test('a code block has a darker title bar above its code, in the code font of the system', async ({
    page,
  }) => {
    const content = await openPage(page, '/guide/code');
    const block = codeBlock(content, 'const stops');
    const code = block.locator('pre');

    expect(await computed(block.locator('> div').first(), 'background-color')).toBe(
      byTheme('rgb(245, 245, 245)', 'rgb(18, 18, 18)'),
    );
    expect(await computed(code, 'background-color')).toBe(
      byTheme('rgb(250, 250, 250)', 'rgb(30, 30, 30)'),
    );
    expect(await computed(code, 'font-size')).toBe('13px');
    expect(await computed(code, 'font-family')).toBe('Menlo, Consolas, monospace');
  });

  test('the header and the search field have their colors, and the site keeps its own hero color', async ({
    page,
  }) => {
    await openPage(page, '/');

    expect(await computed(page.getByRole('banner'), 'background-color')).toBe(
      byTheme('rgb(250, 250, 250)', 'rgb(18, 18, 18)'),
    );
    if (projectTheme() === 'light') {
      const search = page.getByRole('button', { name: /Search/ }).first();
      expect(await computed(search, 'background-color')).toBe('rgb(255, 255, 255)');
    }
    // The example site sets its own hero color in config/styles/hero.css.
    const hero = page.locator('section').filter({
      has: page.getByRole('heading', { level: 1, name: 'Every component, one journey.' }),
    });
    expect(await computed(hero.first(), 'background-color')).toBe(
      byTheme('rgb(241, 242, 240)', 'rgb(36, 40, 43)'),
    );
  });
});

test.describe('side navigation scroll', () => {
  /** The side navigation and the box it scrolls in. */
  function sideNavigation(page: Page) {
    const nav = page.getByRole('navigation', { name: 'Side navigation' });
    return { nav, area: page.locator('aside', { has: nav }) };
  }

  /** Whether the link lies fully inside the visible part of the box. */
  async function fullyInView(link: Locator, area: Locator): Promise<boolean> {
    const [linkBox, areaBox] = await Promise.all([link.boundingBox(), area.boundingBox()]);
    if (!linkBox || !areaBox) return false;
    return linkBox.y >= areaBox.y && linkBox.y + linkBox.height <= areaBox.y + areaBox.height;
  }

  test('a page far down the side navigation shows its link, and the page itself stays at its top', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 300 });
    await openPage(page, '/guide/code');
    const { nav, area } = sideNavigation(page);
    const link = nav.getByRole('link', { name: 'Code' });

    await expect.poll(() => fullyInView(link, area)).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('a category that is also a page shows its link when the page is far down the side navigation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 300 });
    await openPage(page, '/guide/text');
    const { nav, area } = sideNavigation(page);

    await expect.poll(() => fullyInView(nav.getByRole('link', { name: 'Text' }), area)).toBe(true);
  });

  test('a page near the top of the side navigation, and a click on a link in it, leave the side navigation at its top', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 300 });
    await openPage(page, '/guide/callouts');
    const { nav, area } = sideNavigation(page);

    // A click on a link in view must not move the side navigation either.
    await nav.getByRole('link', { name: 'Cards' }).click();
    await expect(nav.getByRole('link', { name: 'Cards' })).toHaveAttribute('aria-current', 'page');
    expect(await area.evaluate((el) => el.scrollTop)).toBe(0);
  });

  test('on a phone, the menu shows the link of a page far down when it opens', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 300 });
    await openPage(page, '/guide/code');
    const { nav, area } = sideNavigation(page);

    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect.poll(() => fullyInView(nav.getByRole('link', { name: 'Code' }), area)).toBe(true);
  });
});
