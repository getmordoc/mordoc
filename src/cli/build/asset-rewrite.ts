/*
 * Copies the favicon, logos and fonts into the built site, and gives their
 * URLs in place of their file paths.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import path from 'node:path';
import fs from 'node:fs/promises';
import type { MordocData } from '../../types/pipeline.js';
import type { ResolvedAssets } from '../../types/assets.js';
import type { ResolvedFont, ResolvedFonts } from '../../types/fonts.js';

/**
 * The URL of the copied files. It starts with an underscore, because Vite
 * writes its own files to `dist/assets/`.
 */
const ASSET_URL_PREFIX = '/_assets';
const ASSET_DIR_NAME = '_assets';

/**
 * Copies the favicon, logos and fonts to `<clientOutDir>/_assets/`, and gives
 * `MordocData` with their URLs. The file paths would be no use to a browser,
 * and would show the build machine's folders in the HTML. The dev server
 * gives the URLs itself (`rewriteAssetsForDev`) and serves the files from
 * `config/assets/`.
 *
 * A copy keeps its file name. The favicon and logos have fixed names, and a
 * font's file type differs from theirs, so no two files get the same name. A
 * missing dark logo is the normal logo, which is simply copied twice.
 */
export async function copyAndRewriteAssets(
  data: MordocData,
  clientOutDir: string,
): Promise<MordocData> {
  const targetDir = path.join(clientOutDir, ASSET_DIR_NAME);
  await fs.mkdir(targetDir, { recursive: true });

  const rewritten: ResolvedAssets = {
    favicon: await copyAndRewriteOne(data.assets.favicon, targetDir),
    logo: await copyAndRewriteOne(data.assets.logo, targetDir),
    logoDark: await copyAndRewriteOne(data.assets.logoDark, targetDir),
  };

  const fonts: ResolvedFonts = {
    body: await copyAndRewriteFontFace(data.fonts.body, targetDir),
    code: await copyAndRewriteFontFace(data.fonts.code, targetDir),
  };

  return { ...data, assets: rewritten, fonts };
}

async function copyAndRewriteOne(
  sourcePath: string | null,
  targetDir: string,
): Promise<string | null> {
  if (sourcePath === null) return null;
  const filename = path.basename(sourcePath);
  await fs.copyFile(sourcePath, path.join(targetDir, filename));
  return `${ASSET_URL_PREFIX}/${filename}`;
}

async function copyAndRewriteFontFace(
  face: ResolvedFont | null,
  targetDir: string,
): Promise<ResolvedFont | null> {
  if (!face) return null;
  return {
    family: face.family,
    regular: await copyAndRewriteOne(face.regular, targetDir),
    italic: await copyAndRewriteOne(face.italic, targetDir),
  };
}
