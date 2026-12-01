/*
 * Tests which content files become pages, and which files are errors.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BuildReport } from '../../dist/core/build-report.js';
import { prepareContentPages } from '../../dist/core/content/loader.js';

/** The test site with the mistakes in its content, as in `validation.test.ts`. */
const site = fileURLToPath(new URL('./errors', import.meta.url));

/** The files the pages come from, relative to `content`, such as `en/index.md`. */
async function pageFiles(): Promise<string[]> {
  const content = await prepareContentPages(site, 'en', ['en', 'de', 'fr'], new BuildReport(site));
  return content.entries
    .filter((entry) => !entry.isFallback)
    .map((entry) =>
      path.relative(path.join(site, 'content'), entry.filePath).split(path.sep).join('/'),
    );
}

test("hidden files and folders in content aren't pages", async () => {
  const files = await pageFiles();

  assert.ok(files.includes('en/index.md'));
  assert.ok(!files.includes('en/.draft.md'));
  assert.ok(!files.includes('en/.obsidian/notes.md'));
});

test("files with a name that isn't allowed aren't pages", async () => {
  const files = await pageFiles();

  assert.ok(files.includes('en/2024_Release.md'));
  for (const file of [
    'en/C#.md',
    'en/_intro.md',
    'en/-draft.md',
    'en/Overview.MD',
    'en/v1.0/install.md',
    'en/v1.0/upgrade.md',
  ]) {
    assert.ok(!files.includes(file), file);
  }
});

test("translated pages without the same file in the default language aren't pages", async () => {
  const files = await pageFiles();

  assert.ok(files.includes('de/index.md'));
  assert.ok(!files.includes('de/anleitung.md'));
  assert.ok(!files.includes('de/Unknown-tag.md'));
});
