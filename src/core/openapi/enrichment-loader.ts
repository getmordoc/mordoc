/*
 * Finds the enrichment files of each API in `api/enrichment/<id>/`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readdir } from 'node:fs/promises';
import { join, sep } from 'node:path';
import type { ApiRegistry, EnrichmentEntry, EnrichmentKind } from '../../types/api.js';

// The enrichment files are in `api/enrichment/<id>/operations/` and
// `api/enrichment/<id>/schemas/`, next to the specs, not in `content/`: they
// are written once, in English, and so every file in `content/` is a page.
// An API without the folder has no enrichment, which is normal.

const ENRICHMENT_DIR = join('api', 'enrichment');

/** Every `.md` file in a folder, at any depth, as a path in it with forward slashes. */
async function findMarkdownFiles(dir: string): Promise<string[]> {
  let entries: string[];
  try {
    entries = (await readdir(dir, { recursive: true })) as unknown as string[];
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return [];
    throw new Error(`Failed to read directory ${dir}: ${(err as Error).message}`);
  }
  return entries
    .filter((entry) => entry.endsWith('.md'))
    .map((entry) => entry.replaceAll(sep, '/'));
}

/** Reads one API's `operations/` or `schemas/` subfolder. */
async function loadKind(
  projectRoot: string,
  specId: string,
  kind: EnrichmentKind,
): Promise<EnrichmentEntry[]> {
  const folderName = kind === 'operation' ? 'operations' : 'schemas';
  const relBase = `api/enrichment/${specId}/${folderName}`;
  const dir = join(projectRoot, ENRICHMENT_DIR, specId, folderName);

  const files = await findMarkdownFiles(dir);
  const out: EnrichmentEntry[] = [];
  for (const file of files) {
    const target = file.replace(/\.md$/, '');
    if (target.includes('/')) {
      // The file name is the operationId or schema name, so a file in a
      // folder names nothing.
      console.warn(
        `⚠ ${relBase}/${file}: enrichment files must sit directly in ${relBase}/ — ` +
          `the filename is the operationId or schema name. Skipped.`,
      );
      continue;
    }
    out.push({ specId, kind, target, filePath: join(dir, file.replaceAll('/', sep)) });
  }
  return out;
}

/** The enrichment files of every API in `config/api.yaml`. */
export async function loadEnrichment(
  projectRoot: string,
  registry: ApiRegistry,
): Promise<EnrichmentEntry[]> {
  const found: EnrichmentEntry[] = [];
  for (const entry of registry.entries) {
    found.push(...(await loadKind(projectRoot, entry.id, 'operation')));
    found.push(...(await loadKind(projectRoot, entry.id, 'schema')));
  }
  return found;
}
