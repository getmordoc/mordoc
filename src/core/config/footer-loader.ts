/*
 * Reads and checks config/navigation/footer.yaml, the lines of the footer.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as yaml from 'js-yaml';
import type { FooterConfig } from '../../types/navigation.js';

export const FOOTER_CONFIG_PATH = join('config', 'navigation', 'footer.yaml');

const ZONE_KEYS = ['start', 'center', 'end'] as const;

/** Matches a YAML sequence item whose value starts with an unquoted "[". */
const UNQUOTED_BRACKET_ITEM_RE = /^\s*-\s*\[/;

/**
 * A hint for the most common YAML error in footer.yaml: a line such as
 * `- [Privacy Policy](/privacy)`, whose `[` YAML reads as the start of a
 * list. js-yaml's own error doesn't say that. Null when no line starts so;
 * the caller then shows js-yaml's error.
 */
function unquotedBracketHint(content: string): string | null {
  const lines = content.split('\n');
  for (const [index, line] of lines.entries()) {
    if (UNQUOTED_BRACKET_ITEM_RE.test(line)) {
      return (
        `footer.yaml:${index + 1}: this line starts with "[", which YAML reads as the start ` +
        `of a list, not text. Wrap it in quotes: - "[text](url)"`
      );
    }
  }
  return null;
}

function validateZone(raw: unknown, zone: string): string[] {
  if (!Array.isArray(raw)) {
    throw new Error(`footer.yaml: "${zone}" must be an array of strings.`);
  }
  for (const [index, line] of raw.entries()) {
    if (typeof line !== 'string' || line === '') {
      throw new Error(`footer.yaml: "${zone}"[${index}] must be a non-empty string.`);
    }
  }
  return raw as string[];
}

/** Checks footer.yaml, and throws an error that names what is wrong. */
function validateFooterConfig(raw: unknown): FooterConfig {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(
      'footer.yaml: file must contain a YAML object with optional "start", "center", "end" keys, each an array of strings.',
    );
  }

  const obj = raw as Record<string, unknown>;

  for (const key of Object.keys(obj)) {
    if (!ZONE_KEYS.includes(key as (typeof ZONE_KEYS)[number])) {
      throw new Error(
        `footer.yaml: unknown key "${key}" — only "start", "center", "end" are supported.`,
      );
    }
  }

  const config: FooterConfig = {};
  for (const zone of ZONE_KEYS) {
    if (obj[zone] !== undefined) {
      config[zone] = validateZone(obj[zone], zone);
    }
  }
  return config;
}

/**
 * config/navigation/footer.yaml, checked. Null without the file, so the site
 * shows Mordoc's own footer. An empty file, or one without lines, gives `{}`:
 * the author wants no footer.
 */
export async function loadFooterConfig(projectRoot: string): Promise<FooterConfig | null> {
  const filePath = join(projectRoot, FOOTER_CONFIG_PATH);

  let content: string;
  try {
    content = await readFile(filePath, 'utf-8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    throw new Error(`Failed to read ${filePath}: ${(err as Error).message}`);
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(content);
  } catch (err) {
    throw new Error(
      unquotedBracketHint(content) ?? `Failed to parse ${filePath}: ${(err as Error).message}`,
    );
  }

  // An empty file parses as null: no footer, not an error.
  if (parsed === null || parsed === undefined) {
    return {};
  }

  return validateFooterConfig(parsed);
}
