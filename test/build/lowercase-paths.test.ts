/*
 * Tests that the built site has its page paths and content links in
 * lowercase, whatever the letter case the author wrote.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { build, copySiteForAllTests } from './test-sites.ts';

// The tests only read the built `links` site, so they share one build.
const dir = copySiteForAllTests('links');

before(() => {
  const { exitCode, problems } = build(dir);
  assert.deepEqual(problems, []);
  assert.equal(exitCode, 0);
});

/** The text of a built file, such as `index.html` or `guide/index.html`. */
const built = (file: string): string => readFileSync(path.join(dir, 'dist', file), 'utf-8');

/** The part of a built page in the first element with this tag, such as `footer`. */
function partOf(page: string, tag: string): string {
  return page.match(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}>`))?.[0] ?? '';
}

test('pages get their path in lowercase, also the language', () => {
  assert.match(
    built('guide/image_sizes/index.html'),
    /<link rel="canonical" href="https:\/\/links\.example\.com\/guide\/image_sizes">/,
  );
  assert.match(built('pt-br/guide/image_sizes/index.html'), /<html lang="pt-BR"/);
  const sitemap = built('sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/links\.example\.com\/guide\/image_sizes<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/links\.example\.com\/pt-br\/guide\/image_sizes<\/loc>/);
});

test('API pages get their path in lowercase, also the id and the language', () => {
  // The API has the id 'Shop', and the site the languages 'en' and 'pt-BR'.
  for (const file of ['api/shop/list-items/index.html', 'pt-br/api/shop/list-items/index.html']) {
    assert.ok(existsSync(path.join(dir, 'dist', file)), file);
  }
});

test('content links in pages are lowercase in the built site', () => {
  const page = partOf(built('links/index.html'), 'article');
  // The Markdown link, the one with a slash at the end, the link tag, the button and the card.
  assert.equal(page.match(/href="\/guide\/image_sizes"/g)?.length, 5);
  assert.match(page, /href="\/guide\/image_sizes#Top"/);
  assert.match(page, /href="\/images\/Logo\.png"/);
  assert.match(page, /href="\/api\/shop\/list-items"/);
  // pt-BR has no links.md, so its page shows the English page.
  assert.match(page, /href="\/pt-br\/links"/);
  assert.doesNotMatch(page, /href="[^"]*Image_Sizes/);
});

test('links in the texts of an API page are lowercase in the built site', () => {
  const html = built('api/shop/list-items/index.html');
  // An API page has articles inside its article, so it is taken up to its last end.
  const page = html.slice(html.indexOf('<article'), html.lastIndexOf('</article>'));
  // The link in the enrichment file, and the one in the description of a parameter in the spec.
  assert.equal(page.match(/href="\/guide\/image_sizes"/g)?.length, 2);
  assert.match(page, /href="\/api\/shop\/list-items"/);
  assert.doesNotMatch(page, /href="[^"]*(Image_Sizes|List-Items)/);
});

test('content links in the navigation, the header and the footer are lowercase in the built site', () => {
  const home = built('index.html');
  for (const part of ['header', 'aside', 'footer']) {
    assert.match(partOf(home, part), /href="\/guide\/image_sizes"/, part);
  }
  // The footer in pt-BR shows the translated line, with its link in lowercase.
  const homeInPortuguese = built('pt-br/index.html');
  assert.match(partOf(homeInPortuguese, 'footer'), /Leia sobre/);
  assert.match(partOf(homeInPortuguese, 'footer'), /href="\/pt-br\/guide\/image_sizes"/);
});
