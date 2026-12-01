/*
 * Reads config/variables.yaml, the variables authors use in pages.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as yaml from 'js-yaml';

const VARIABLES_PATH = join('config', 'variables.yaml');

/**
 * The variables of config/variables.yaml, for Markdoc's `variables`; empty
 * without the file. A value can be any YAML value, such as a text, number or
 * boolean.
 */
export async function loadVariables(projectRoot: string): Promise<Record<string, unknown>> {
  const filePath = join(projectRoot, VARIABLES_PATH);

  let content: string;
  try {
    content = await readFile(filePath, 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return {};
    }
    throw new Error(`Failed to read ${filePath}: ${(err as Error).message}`);
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(content);
  } catch (err) {
    throw new Error(`Failed to parse ${filePath}: ${(err as Error).message}`);
  }

  if (parsed === null || parsed === undefined) {
    return {};
  }

  if (typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(
      `${filePath}: must contain a YAML mapping (key: value pairs), not a list or scalar.`,
    );
  }

  return parsed as Record<string, unknown>;
}
