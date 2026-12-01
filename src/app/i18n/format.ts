/*
 * Fills in the `{name}` placeholders of a text of Mordoc's interface.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/**
 * The text with its `{name}` placeholders filled in from `vars`, without
 * plural rules. A placeholder without a value stays, so it shows.
 */
export function formatUiString(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : match,
  );
}
