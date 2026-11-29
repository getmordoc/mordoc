import type { LanguageConfig } from '../types/language.js';
import type { SidenavConfig } from '../types/navigation.js';

/**
 * Lang utilities for the React app. Imports only types from src/types/:
 * src/app/ ships as source and the user's Vite compiles it, so it may not
 * import code from outside its own directory.
 */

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
    // `label` is only ever absent on an unresolved `operation:` item, which
    // the build fills in from the spec's summary before navigation ships.
    label: resolveLabel(item.label ?? '', lang, defaultLanguage, translations),
    path: item.path !== undefined ? `${prefix}${item.path}` : undefined,
    children: item.children
      ? applyLangToSidenav(item.children, prefix, lang, defaultLanguage, translations)
      : undefined,
  }));
}
