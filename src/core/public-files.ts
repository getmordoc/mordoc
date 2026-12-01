/*
 * Finds the files in `public`, which the built site serves as they are.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

/** The folder in the project whose files the built site serves as they are. */
const PUBLIC_DIR = 'public';

/**
 * Finds every file in `public`, at any depth, also hidden files such as
 * `.well-known/security.txt`, and returns its path as a link to it, in its
 * own letter case, such as `/images/Logo.png`. Returns an empty list when
 * the project has no `public` folder.
 *
 * @param projectRoot - Absolute path to the project's root directory.
 */
export async function findPublicFiles(projectRoot: string): Promise<string[]> {
  const publicDir = join(projectRoot, PUBLIC_DIR);
  let entries: Dirent[];
  try {
    entries = await readdir(publicDir, { recursive: true, withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw new Error(`Failed to read directory ${publicDir}: ${(err as Error).message}`);
  }
  return entries
    .filter((entry) => entry.isFile())
    .map(
      (entry) => `/${relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join('/')}`,
    );
}
