/*
 * Finds the site's favicon and logos in config/assets/.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { access } from 'node:fs/promises';
import { join } from 'node:path';
import type { ResolvedAssets } from '../../types/assets.js';

const ASSETS_DIR = join('config', 'assets');
const LOGO_EXTENSIONS = ['svg', 'png', 'jpg'];

/** The path, when the file exists. */
async function findFile(filePath: string): Promise<string | null> {
  try {
    await access(filePath);
    return filePath;
  } catch {
    return null;
  }
}

/** The first of `<baseName>.svg`, `.png` and `.jpg` that exists. */
async function findFileByBaseName(dir: string, baseName: string): Promise<string | null> {
  for (const ext of LOGO_EXTENSIONS) {
    const result = await findFile(join(dir, `${baseName}.${ext}`));
    if (result) return result;
  }
  return null;
}

/**
 * The favicon and logos in config/assets/. Each is optional: a missing file
 * is null, never an error. Without `logo-dark`, dark mode uses the logo.
 */
export async function loadAssets(projectRoot: string): Promise<ResolvedAssets> {
  const assetsDir = join(projectRoot, ASSETS_DIR);

  const favicon = await findFile(join(assetsDir, 'favicon.ico'));
  const logo = await findFileByBaseName(assetsDir, 'logo');
  const logoDarkFile = await findFileByBaseName(assetsDir, 'logo-dark');
  const logoDark = logoDarkFile ?? logo;

  return { favicon, logo, logoDark };
}
