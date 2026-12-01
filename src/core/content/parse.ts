/*
 * Reads the content files and parses them with Markdoc, with their
 * frontmatter.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readFile } from 'node:fs/promises';
import Markdoc from '@markdoc/markdoc';
import * as yaml from 'js-yaml';
import type { ContentMap, Frontmatter, ParsedPage } from '../../types/content.js';

/** Parses a page's frontmatter, which needs at least a `title`. */
function parseFrontmatter(raw: string | undefined, filePath: string): Frontmatter {
  if (!raw || raw.trim() === '') {
    throw new Error(
      `${filePath}: missing frontmatter.\n` +
        `Every content file must have a YAML frontmatter block with at least a "title" field.`,
    );
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(raw);
  } catch (err) {
    throw new Error(`${filePath}: invalid frontmatter YAML — ${(err as Error).message}`);
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error(`${filePath}: frontmatter must be a YAML object.`);
  }

  const obj = parsed as Record<string, unknown>;

  if (typeof obj.title !== 'string' || obj.title === '') {
    throw new Error(`${filePath}: frontmatter "title" is required and must be a non-empty string.`);
  }

  return parsed as Frontmatter;
}

/**
 * Parses every content page, from `prepareContentPages()`. The table of
 * contents is made later, in `transform.ts`, from the rendered headings.
 */
export async function parseContent(contentMap: ContentMap): Promise<ParsedPage[]> {
  const pages: ParsedPage[] = [];

  for (const entry of contentMap.entries) {
    let raw: string;
    try {
      raw = await readFile(entry.filePath, 'utf-8');
    } catch (err) {
      throw new Error(`Failed to read ${entry.filePath}: ${(err as Error).message}`);
    }

    // The file path makes Markdoc put it in every node's location, so its
    // validation results name the file without Mordoc adding it.
    const ast = Markdoc.parse(raw, entry.filePath);
    const frontmatter = parseFrontmatter(
      ast.attributes.frontmatter as string | undefined,
      entry.filePath,
    );

    pages.push({ entry, frontmatter, ast });
  }

  return pages;
}
