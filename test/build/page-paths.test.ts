/*
 * Tests the rules for page names and paths, and the check for duplicate
 * paths.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildReport } from '../../dist/core/build-report.js';
import {
  checkDuplicatePaths,
  findDuplicatePaths,
  prependLanguage,
} from '../../dist/core/page-paths.js';

test('a path in the default language stays as it is', () => {
  assert.equal(prependLanguage('/guide', 'en', 'en'), '/guide');
  assert.equal(prependLanguage('/', 'en', 'en'), '/');
});

test('a path in another language starts with the language in lowercase', () => {
  assert.equal(prependLanguage('/guide', 'pt-BR', 'en'), '/pt-br/guide');
  assert.equal(
    prependLanguage('/api/shop/create-payment', 'de', 'en'),
    '/de/api/shop/create-payment',
  );
});

test('the home page in another language is the language alone', () => {
  assert.equal(prependLanguage('/', 'de', 'en'), '/de');
});

/** A content page at a path, from a file; `copy` makes it a page in `de` that shows the file. */
function contentPage(routePath: string, file: string, copy = false) {
  return {
    language: copy ? 'de' : 'en',
    routePath,
    filePath: `/project/${file}`,
    shownPath: file,
    isFallback: copy,
  };
}

/** An API page of an API with the spec `shop.yaml`; `copy` makes it the page in `de`. */
function apiPage(routePath: string, operationId: string, copy = false, apiId = 'shop') {
  return {
    routePath,
    language: copy ? 'de' : 'en',
    isFallback: copy,
    apiId,
    specPath: 'api/specs/shop.yaml',
    operationId,
  };
}

test('two pages with the same path when letter case is ignored are a duplicate', () => {
  const pages = [
    contentPage('/setup', 'content/en/setup/index.md'),
    contentPage('/setup', 'content/en/Setup.md'),
  ];
  assert.deepEqual(findDuplicatePaths(pages, [], []), [
    { path: '/setup', claimedBy: ['content/en/Setup.md', 'content/en/setup/index.md'] },
  ]);
});

test('a page and an API page, or two API pages, with the same path are a duplicate', () => {
  const pages = [contentPage('/api/shop/create-payment', 'content/en/api/shop/create-payment.md')];
  const apiPages = [
    apiPage('/api/shop/create-payment', 'createPayment'),
    apiPage('/api/shop/list-items', 'listItems'),
    apiPage('/api/shop/list-items', 'list_items'),
  ];
  assert.deepEqual(findDuplicatePaths(pages, apiPages, []), [
    {
      path: '/api/shop/create-payment',
      claimedBy: [
        'api/specs/shop.yaml operation createPayment',
        'content/en/api/shop/create-payment.md',
      ],
    },
    {
      path: '/api/shop/list-items',
      claimedBy: [
        'api/specs/shop.yaml operation listItems',
        'api/specs/shop.yaml operation list_items',
      ],
    },
  ]);
});

test('a file in public claims its own path, and an index.html the path of its folder, in any letter case', () => {
  const pages = [
    contentPage('/', 'content/en/index.md'),
    contentPage('/guide', 'content/en/guide.md'),
  ];
  assert.deepEqual(findDuplicatePaths(pages, [], ['/Guide/INDEX.html', '/index.html']), [
    { path: '/', claimedBy: ['content/en/index.md', 'public/index.html'] },
    { path: '/guide', claimedBy: ['content/en/guide.md', 'public/Guide/INDEX.html'] },
  ]);
  assert.deepEqual(
    findDuplicatePaths([contentPage('/guide', 'content/en/guide.md')], [], ['/guide']),
    [{ path: '/guide', claimedBy: ['content/en/guide.md', 'public/guide'] }],
  );
});

test('a page and a folder in public with the same name are no duplicate', () => {
  const pages = [contentPage('/images', 'content/en/images.md')];
  assert.deepEqual(findDuplicatePaths(pages, [], ['/images/logo.png']), []);
});

test('a path that only copies in another language claim is no duplicate of its own', () => {
  const pages = [
    contentPage('/setup', 'content/en/Setup.md'),
    contentPage('/setup', 'content/en/setup/index.md'),
    contentPage('/de/setup', 'content/en/Setup.md', true),
    contentPage('/de/setup', 'content/en/setup/index.md', true),
  ];
  assert.deepEqual(
    findDuplicatePaths(pages, [], []).map((duplicate) => duplicate.path),
    ['/setup'],
  );
});

test('a copy in another language and a file in public with the same path are a duplicate', () => {
  const pages = [
    contentPage('/about', 'content/en/about.md'),
    contentPage('/de/about', 'content/en/about.md', true),
  ];
  assert.deepEqual(
    findDuplicatePaths(pages, [apiPage('/de/api/shop/x', 'x', true)], ['/de/about/index.html']),
    [{ path: '/de/about', claimedBy: ['content/en/about.md', 'public/de/about/index.html'] }],
  );
});

/** The paths of the pages that `checkDuplicatePaths` keeps, and the messages it reports. */
function check(
  contentPages: ReturnType<typeof contentPage>[],
  apiPages: ReturnType<typeof apiPage>[],
  publicFiles: string[],
) {
  const report = new BuildReport('/project');
  const kept = checkDuplicatePaths(contentPages, apiPages, publicFiles, report);
  return {
    contentPaths: kept.contentPages.map((page) => page.routePath),
    apiPaths: kept.apiPages.map((page) => page.routePath),
    errorCount: report.errorCount,
  };
}

test('the pages that claim a duplicate path are left out, with their copies, and one error is reported for each path', () => {
  const pages = [
    contentPage('/', 'content/en/index.md'),
    contentPage('/setup', 'content/en/Setup.md'),
    contentPage('/setup', 'content/en/setup/index.md'),
    contentPage('/de/setup', 'content/en/Setup.md', true),
    contentPage('/de/setup', 'content/en/setup/index.md', true),
  ];
  const apiPages = [
    apiPage('/api/shop/list-items', 'listItems'),
    apiPage('/api/shop/list-items', 'list_items'),
    apiPage('/de/api/shop/list-items', 'listItems', true),
    apiPage('/de/api/shop/list-items', 'list_items', true),
  ];
  assert.deepEqual(check(pages, apiPages, []), {
    contentPaths: ['/'],
    apiPaths: [],
    errorCount: 2,
  });
});

test('a copy that claims the path of a file in public is left out, and its page in the default language is kept', () => {
  const pages = [
    contentPage('/about', 'content/en/about.md'),
    contentPage('/de/about', 'content/en/about.md', true),
  ];
  assert.deepEqual(check(pages, [], ['/de/about/index.html']), {
    contentPaths: ['/about'],
    apiPaths: [],
    errorCount: 1,
  });
});

test('two APIs with the same spec file each keep the copies of their own operations', () => {
  const apiPages = [
    apiPage('/api/shop/list-items', 'listItems'),
    apiPage('/de/api/shop/list-items', 'listItems', true),
    apiPage('/orders/list-items', 'listItems', false, 'orders'),
    apiPage('/de/orders/list-items', 'listItems', true, 'orders'),
  ];
  const pages = [contentPage('/api/shop/list-items', 'content/en/api/shop/list-items.md')];
  assert.deepEqual(check(pages, apiPages, []), {
    contentPaths: [],
    apiPaths: ['/orders/list-items', '/de/orders/list-items'],
    errorCount: 1,
  });
});
