/*
 * Tests the `<html>` tag of the built pages, with and without a top
 * navigation.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build, copySite } from './test-sites.ts';

/** Builds the site in `dir`, and gives the `<html>` tag of its guide page. */
function htmlTagOfGuide(dir: string): string {
  const { exitCode, output } = build(dir);
  assert.equal(exitCode, 0, output);
  const html = readFileSync(path.join(dir, 'dist', 'guide', 'index.html'), 'utf-8');
  return html.match(/<html[^>]*>/)?.[0] ?? '';
}

test('a page of a site with a top navigation has the class for its header row on <html>', (t) => {
  assert.equal(
    htmlTagOfGuide(copySite(t, 'top-navigation')),
    '<html lang="en" class="has-topnav">',
  );
});

test('a page of a site with only a side navigation has no class on <html>', (t) => {
  const dir = copySite(t, 'top-navigation');
  const navigation = path.join(dir, 'config', 'navigation');
  rmSync(path.join(navigation, 'topnav.yaml'));
  rmSync(path.join(navigation, 'guide.yaml'));
  writeFileSync(path.join(navigation, 'sidenav.yaml'), '- label: Guide\n  path: /guide\n');

  assert.equal(htmlTagOfGuide(dir), '<html lang="en" class="">');
});
