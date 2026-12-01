/*
 * Compares page paths in the browser.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/**
 * True for the same path, in any letter case, and with or without a slash at
 * the end. The router finds `/Foo` as `/foo`, and a search result can lead
 * to `/foo/`, where the navigation has `/foo`.
 */
export function samePath(a: string, b: string): boolean {
  const norm = (p: string) => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p).toLowerCase();
  return norm(a) === norm(b);
}
