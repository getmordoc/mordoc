/*
 * Reads and checks the side navigation files in config/navigation/.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as yaml from 'js-yaml';
import type { SidenavConfig, SidenavItem } from '../../types/navigation.js';

/** The folder of the navigation files, relative to the project. */
export const NAV_DIR = join('config', 'navigation');
/** The side navigation of a site without a top navigation. */
export const DEFAULT_SIDENAV = 'sidenav.yaml';

function validateItem(item: unknown, location: string, fileName: string): SidenavItem {
  if (typeof item !== 'object' || item === null) {
    throw new Error(`${fileName}: ${location} must be an object.`);
  }

  const obj = item as Record<string, unknown>;

  if (obj.operation !== undefined && (typeof obj.operation !== 'string' || obj.operation === '')) {
    throw new Error(`${fileName}: ${location}.operation must be a non-empty string when provided.`);
  }

  // An `operation` item may leave out its label: it gets the spec's `summary`
  // when the operation is found.
  const labelOptional = obj.operation !== undefined;
  if (obj.label === undefined && labelOptional) {
    // Filled in later.
  } else if (typeof obj.label !== 'string' || obj.label === '') {
    throw new Error(`${fileName}: ${location}.label is required and must be a non-empty string.`);
  }

  if (obj.path !== undefined && (typeof obj.path !== 'string' || obj.path === '')) {
    throw new Error(`${fileName}: ${location}.path must be a non-empty string when provided.`);
  }

  if (obj.operation !== undefined && obj.path !== undefined) {
    throw new Error(
      `${fileName}: ${location} declares both "operation" and "path". Use "operation" alone — ` +
        `its route is derived from the spec and the registry's content prefix.`,
    );
  }

  if (obj.expanded !== undefined && typeof obj.expanded !== 'boolean') {
    throw new Error(`${fileName}: ${location}.expanded must be a boolean when provided.`);
  }

  if (obj.children !== undefined) {
    if (!Array.isArray(obj.children)) {
      throw new Error(`${fileName}: ${location}.children must be an array.`);
    }

    if (obj.children.length === 0) {
      throw new Error(`${fileName}: ${location}.children must not be empty when provided.`);
    }

    for (const [i, child] of (obj.children as unknown[]).entries()) {
      validateItem(child, `${location}.children[${i}]`, fileName);
    }
  }

  if (obj.path === undefined && obj.children === undefined && obj.operation === undefined) {
    throw new Error(
      `${fileName}: ${location} must have either "path", "operation", "children", or both.`,
    );
  }

  return item as SidenavItem;
}

function validateSidenavArray(raw: unknown, fileName: string): SidenavConfig {
  if (!Array.isArray(raw)) {
    throw new Error(`${fileName}: file must contain a YAML array at the top level.`);
  }

  if (raw.length === 0) {
    throw new Error(`${fileName}: navigation array must not be empty.`);
  }

  return raw.map((item, index) => validateItem(item, `items[${index}]`, fileName));
}

/** A side navigation file, checked: sidenav.yaml, or a file that topnav.yaml names. */
export async function loadSidenavFile(filePath: string): Promise<SidenavConfig> {
  const fileName = filePath.split(/[\\/]/).pop() ?? filePath;

  let content: string;
  try {
    content = await readFile(filePath, 'utf-8');
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      throw new Error(`Sidenav file not found: ${filePath}`);
    }
    throw new Error(`Failed to read ${filePath}: ${(err as Error).message}`);
  }

  let parsed: unknown;
  try {
    parsed = yaml.load(content);
  } catch (err) {
    throw new Error(`Failed to parse ${filePath}: ${(err as Error).message}`);
  }

  return validateSidenavArray(parsed, fileName);
}

/** config/navigation/sidenav.yaml, for a site without a top navigation. */
export async function loadSidenavConfig(projectRoot: string): Promise<SidenavConfig> {
  const filePath = join(projectRoot, NAV_DIR, DEFAULT_SIDENAV);
  return loadSidenavFile(filePath);
}
