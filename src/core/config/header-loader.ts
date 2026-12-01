/*
 * Reads and checks config/navigation/headernav.yaml, the links on the right
 * side of the header.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as yaml from 'js-yaml';
import type { HeaderLinksConfig } from '../../types/navigation.js';

export const HEADER_CONFIG_PATH = join('config', 'navigation', 'headernav.yaml');

const VALID_VARIANTS: ReadonlySet<string> = new Set(['link', 'primary', 'secondary']);

/** Checks headernav.yaml, and throws an error that names the wrong item. */
function validateHeaderLinks(raw: unknown): HeaderLinksConfig {
  if (!Array.isArray(raw)) {
    throw new Error('headernav.yaml: file must contain a YAML array at the top level.');
  }

  for (const [index, entry] of (raw as unknown[]).entries()) {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error(`headernav.yaml: items[${index}] must be an object.`);
    }

    const obj = entry as Record<string, unknown>;

    if (typeof obj.label !== 'string' || obj.label === '') {
      throw new Error(
        `headernav.yaml: items[${index}].label is required and must be a non-empty string.`,
      );
    }

    if (typeof obj.path !== 'string' || obj.path === '') {
      throw new Error(
        `headernav.yaml: items[${index}].path is required and must be a non-empty string.`,
      );
    }

    if (obj.variant !== undefined) {
      if (typeof obj.variant !== 'string' || !VALID_VARIANTS.has(obj.variant)) {
        throw new Error(
          `headernav.yaml: items[${index}].variant must be 'link', 'primary', or 'secondary'.`,
        );
      }
    }
  }

  return raw as HeaderLinksConfig;
}

/** The links of config/navigation/headernav.yaml, checked; empty without the file. */
export async function loadHeaderLinks(projectRoot: string): Promise<HeaderLinksConfig> {
  const filePath = join(projectRoot, HEADER_CONFIG_PATH);

  let content: string;
  try {
    content = await readFile(filePath, 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw new Error(`Failed to read ${filePath}: ${(err as Error).message}`);
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(content);
  } catch (err) {
    throw new Error(`Failed to parse ${filePath}: ${(err as Error).message}`);
  }

  return validateHeaderLinks(parsed);
}
