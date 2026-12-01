/*
 * Finds the language in a path, and translates the site's own labels, in
 * the browser.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { LanguageConfig } from '../types/language.js';
import type { SidenavConfig } from '../types/navigation.js';

// Only types from src/types/: src/app/ is compiled by the site's Vite, so it
// imports no code from outside src/app/.

export function detectCurrentLang(
  pathname: string,
  language: LanguageConfig | null,
  defaultLanguage: string,
): string {
  if (!language || language.languages.length <= 1) return defaultLanguage;
  // Paths have the language in lowercase, such as `/pt-br` for `pt-BR`, so
  // it is found without letter case and given as configured.
  const firstSegment = (pathname.split('/').filter(Boolean)[0] ?? '').toLowerCase();
  const nonDefault = language.languages.filter((l) => l !== defaultLanguage);
  return nonDefault.find((l) => l.toLowerCase() === firstSegment) ?? defaultLanguage;
}

/** The start of the paths in a language, in lowercase, such as `/pt-br`; none for the default language. */
export function buildLangPrefix(lang: string, defaultLanguage: string): string {
  return lang === defaultLanguage ? '' : `/${lang.toLowerCase()}`;
}

/** Removes the language from the start of a path, in any letter case. */
export function stripLangPrefix(pathname: string, lang: string, defaultLanguage: string): string {
  if (lang === defaultLanguage) return pathname;
  const prefix = buildLangPrefix(lang, defaultLanguage);
  const stripped = pathname.toLowerCase().startsWith(prefix)
    ? pathname.slice(prefix.length)
    : pathname;
  return stripped || '/';
}

export function resolveLabel(
  defaultLabel: string,
  lang: string,
  defaultLanguage: string,
  translations: Record<string, Record<string, string>>,
): string {
  if (lang === defaultLanguage) return defaultLabel;
  return translations[lang]?.[defaultLabel] ?? defaultLabel;
}

export function applyLangToSidenav(
  items: SidenavConfig,
  prefix: string,
  lang: string,
  defaultLanguage: string,
  translations: Record<string, Record<string, string>>,
): SidenavConfig {
  return items.map((item) => ({
    ...item,
    // Only an `operation` item has no label, and the build gives it the
    // spec's summary.
    label: resolveLabel(item.label ?? '', lang, defaultLanguage, translations),
    path: item.path !== undefined ? `${prefix}${item.path}` : undefined,
    children: item.children
      ? applyLangToSidenav(item.children, prefix, lang, defaultLanguage, translations)
      : undefined,
  }));
}
