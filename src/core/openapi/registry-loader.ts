/*
 * Reads and checks config/api.yaml, the list of a site's APIs.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as yaml from 'js-yaml';
import type { ApiRegistry, ApiRegistryEntry } from '../../types/api.js';

/** The file with the site's APIs. */
export const API_CONFIG_PATH = join('config', 'api.yaml');

const FILE_LABEL = 'config/api.yaml';

/** Checks an optional text field; `undefined` without it. */
function optionalString(
  obj: Record<string, unknown>,
  key: string,
  location: string,
): string | undefined {
  if (obj[key] === undefined) return undefined;
  if (typeof obj[key] !== 'string' || obj[key] === '') {
    throw new Error(`${FILE_LABEL}: ${location}.${key} must be a non-empty string when provided.`);
  }
  return obj[key];
}

function validateEntry(raw: unknown, location: string): ApiRegistryEntry {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`${FILE_LABEL}: ${location} must be an object.`);
  }
  const obj = raw as Record<string, unknown>;

  for (const key of ['id', 'spec'] as const) {
    if (typeof obj[key] !== 'string' || obj[key] === '') {
      throw new Error(
        `${FILE_LABEL}: ${location}.${key} is required and must be a non-empty string.`,
      );
    }
  }

  // The characters of the id are checked by `validateEntryNames`, which
  // `prepareApiPages` calls, with the route prefix it makes.
  const id = obj.id as string;

  return {
    id,
    spec: obj.spec as string,
    routePrefix: optionalString(obj, 'routePrefix', location),
  };
}

/**
 * `config/api.yaml`, checked; null for a site without API pages. It is a
 * list:
 *
 * ```yaml
 * - id: payments
 *   spec: payments.yaml
 * ```
 *
 * Or an object with `specs`, to also set `strict`:
 *
 * ```yaml
 * strict: true
 * specs:
 *   - id: payments
 *     ...
 * ```
 */
export async function loadApiRegistry(projectRoot: string): Promise<ApiRegistry | null> {
  let content: string;
  try {
    content = await readFile(join(projectRoot, API_CONFIG_PATH), 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new Error(`Failed to read ${FILE_LABEL}: ${(err as Error).message}`);
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(content);
  } catch (err) {
    throw new Error(`Failed to parse ${FILE_LABEL}: ${(err as Error).message}`);
  }

  let strict = false;
  let rawEntries: unknown;

  if (Array.isArray(parsed)) {
    rawEntries = parsed;
  } else if (typeof parsed === 'object' && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    if (obj.strict !== undefined) {
      if (typeof obj.strict !== 'boolean') {
        throw new Error(`${FILE_LABEL}: "strict" must be a boolean when provided.`);
      }
      strict = obj.strict;
    }
    if (!Array.isArray(obj.specs)) {
      throw new Error(
        `${FILE_LABEL}: expected either a top-level array of API entries, or an ` +
          `object with a "specs" array.`,
      );
    }
    rawEntries = obj.specs;
  } else {
    throw new Error(
      `${FILE_LABEL}: expected either a top-level array of API entries, or an ` +
        `object with a "specs" array.`,
    );
  }

  const list = rawEntries as unknown[];
  if (list.length === 0) {
    throw new Error(`${FILE_LABEL}: at least one API entry is required.`);
  }

  const entries = list.map((raw, i) => validateEntry(raw, `entries[${i}]`));

  const seenIds = new Set<string>();
  for (const entry of entries) {
    if (seenIds.has(entry.id)) {
      throw new Error(`${FILE_LABEL}: duplicate API id "${entry.id}".`);
    }
    seenIds.add(entry.id);
  }

  return { strict, entries };
}
