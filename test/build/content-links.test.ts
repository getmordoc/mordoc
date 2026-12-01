/*
 * Tests how the links an author writes are checked and prepared.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { prepareContentLink, prepareContentLinks } from '../../dist/core/content/content-links.js';

/** The pages, also API pages, and files in `public` the links in these tests can lead to. */
const targets = {
  pagePaths: [
    '/',
    '/guide/image_sizes',
    '/de',
    '/de/guide/image_sizes',
    '/api/shop/list-items',
    '/de/api/shop/list-items',
  ],
  publicFiles: ['/images/Logo.png'],
};

test('links to a heading, another website or an e-mail address stay as written', () => {
  for (const link of [
    '#Top',
    '//cdn.example.com/x.js',
    'https://example.com/Guide',
    'mailto:info@example.com',
  ]) {
    assert.deepEqual(prepareContentLink(link, targets), { link });
  }
});

test('a content link becomes lowercase, and keeps its query and heading as written', () => {
  assert.deepEqual(prepareContentLink('/Guide/Image_Sizes', targets), {
    link: '/guide/image_sizes',
  });
  assert.deepEqual(prepareContentLink('/DE/Guide/Image_Sizes', targets), {
    link: '/de/guide/image_sizes',
  });
  assert.deepEqual(prepareContentLink('/Guide/Image_Sizes?Size=Large#Top', targets), {
    link: '/guide/image_sizes?Size=Large#Top',
  });
});

test('a content link loses a slash at the end, except the home page', () => {
  assert.deepEqual(prepareContentLink('/Guide/Image_Sizes/', targets), {
    link: '/guide/image_sizes',
  });
  assert.deepEqual(prepareContentLink('/', targets), { link: '/' });
});

test('a link to a file in public stays as written', () => {
  assert.deepEqual(prepareContentLink('/images/Logo.png', targets), { link: '/images/Logo.png' });
});

test('a link to an API page becomes lowercase, also in another language', () => {
  assert.deepEqual(prepareContentLink('/API/Shop/List-Items', targets), {
    link: '/api/shop/list-items',
  });
  assert.deepEqual(prepareContentLink('/DE/API/Shop/List-Items', targets), {
    link: '/de/api/shop/list-items',
  });
});

test('a link to an API page that does not exist, or to a route prefix without a page, is a problem', () => {
  for (const link of ['/api/shop/old-operation', '/api/shop']) {
    assert.deepEqual(prepareContentLink(link, targets), {
      problem: `The link '${link}' leads to no page.`,
    });
  }
});

test('a link to a file in public in another letter case leads to no page', () => {
  assert.deepEqual(prepareContentLink('/images/logo.png', targets), {
    problem: "The link '/images/logo.png' leads to no page.",
  });
});

test('a content link that leads to no page is a problem', () => {
  assert.deepEqual(prepareContentLink('/old-page', targets), {
    problem: "The link '/old-page' leads to no page.",
  });
});

test('a link without a slash at the start is a problem', () => {
  for (const link of ['guide', './my-first-page.md', 'example.com']) {
    assert.deepEqual(prepareContentLink(link, targets), {
      problem: `The link '${link}' must start with a slash, such as '/guide', or with 'https://' when it leads to another website.`,
    });
  }
});

/** A project folder for the files the problems name; nothing is read from it. */
const projectRoot = path.resolve('project');

test('the top navigation and its side navigations are prepared, and a problem names the file', () => {
  const config = {
    navigation: {
      kind: 'topnav' as const,
      topnav: [
        {
          label: 'Guide',
          path: '/Guide/Image_Sizes',
          sidenavSource: 'guide.yaml',
          sidenav: [{ label: 'Group', children: [{ label: 'Old', path: '/Old-Page' }] }],
        },
      ],
    },
    headerLinks: [],
    footer: null,
    translations: {},
  };

  const problems = prepareContentLinks(config, targets, projectRoot);

  assert.equal(config.navigation.topnav[0].path, '/guide/image_sizes');
  assert.equal(config.navigation.topnav[0].sidenav[0].children[0].path, '/Old-Page');
  assert.deepEqual(problems, [
    {
      file: path.join(projectRoot, 'config', 'navigation', 'guide.yaml'),
      level: 'error',
      message: "The link '/Old-Page' leads to no page.",
    },
  ]);
});

test('a footer line is changed in the footer and as a key in the translations', () => {
  const line = 'Read about [image sizes](/Guide/Image_Sizes)';
  const config = {
    navigation: { kind: 'sidenav' as const, sidenav: [] },
    headerLinks: [],
    footer: { end: [line] },
    translations: { de: { [line]: 'Lies über [Bildgrößen](/DE/Guide/Image_Sizes)' } },
  };

  const problems = prepareContentLinks(config, targets, projectRoot);

  assert.deepEqual(problems, []);
  assert.deepEqual(config.footer.end, ['Read about [image sizes](/guide/image_sizes)']);
  assert.deepEqual(config.translations.de, {
    'Read about [image sizes](/guide/image_sizes)': 'Lies über [Bildgrößen](/de/guide/image_sizes)',
  });
});
