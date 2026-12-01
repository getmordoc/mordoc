/*
 * Tests that every source file starts with the header of CONTRIBUTING.md.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

/** The folders with source files, and the file types that are source files. */
const SOURCE_FOLDERS = ['src', 'bin', 'test'];
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.css']);

/** Folders with files that are made or installed, not written. */
const SKIPPED_FOLDERS = new Set(['dist', 'node_modules']);

const COPYRIGHT = ' * Copyright (c) 2026 The Mordoc Authors';
const LICENSE = ' * SPDX-License-Identifier: MIT';

/** Every source file, as a path from the root of the repository with forward slashes. */
function sourceFiles(): string[] {
  return SOURCE_FOLDERS.flatMap((folder) =>
    readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name)))
      .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
      .filter((file) => !file.split(path.sep).some((name) => SKIPPED_FOLDERS.has(name)))
      .map((file) => file.split(path.sep).join('/')),
  );
}

/**
 * Whether the file starts with a header: a `/*` comment with the copyright and
 * license lines. A `#!` line before it is allowed, because Node needs it first.
 */
function hasHeader(text: string): boolean {
  const lines = text.split(/\r?\n/);
  if (lines[0]?.startsWith('#!')) lines.shift();
  if (lines[0] !== '/*') return false;
  const end = lines.indexOf(' */');
  const header = end === -1 ? [] : lines.slice(0, end);
  return header.includes(COPYRIGHT) && header.includes(LICENSE);
}

test('every source file in src, bin and test starts with the copyright and license header', () => {
  const withoutHeader = sourceFiles().filter(
    (file) => !hasHeader(readFileSync(path.join(root, file), 'utf-8')),
  );
  assert.deepEqual(withoutHeader, [], 'These files have no header; see CONTRIBUTING.md.');
});
