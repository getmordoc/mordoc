/*
 * Turns text into slugs, such as the ids of headings.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/**
 * The text as a slug that fits in a URL: lowercase, without accents, with a
 * hyphen for each run of other characters, and no hyphen at either end. For
 * the ids of headings, use {@link createSlugger}, so two equal headings get
 * different ids.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Gives a slug that it hasn't given before. */
export type Slugger = (text: string) => string;

/**
 * A slugger for one page: the first `overview` stays `overview`, the next
 * ones become `overview-2`, `overview-3`, and so on.
 */
export function createSlugger(): Slugger {
  const used = new Set<string>();
  return (text: string): string => {
    const base = slugify(text);
    let candidate = base;
    let n = 2;
    while (used.has(candidate)) {
      candidate = `${base}-${n}`;
      n += 1;
    }
    used.add(candidate);
    return candidate;
  };
}
