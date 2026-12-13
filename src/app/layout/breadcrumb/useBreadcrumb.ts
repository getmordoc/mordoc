/*
 * Finds the breadcrumb trail of a page in the side navigation.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useLocation } from 'react-router';
import { useMordocData } from '../../data-context.js';
import {
  detectCurrentLang,
  buildLangPrefix,
  stripLangPrefix,
  resolveLabel,
  applyLangToSidenav,
} from '../../lang-utils.js';
import { samePath } from '../../path-utils.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import type { SidenavConfig } from '../../../types/navigation.js';

export interface BreadcrumbEntry {
  label: string;
  path?: string;
}

function findBreadcrumb(
  items: SidenavConfig,
  targetPath: string,
  ancestors: BreadcrumbEntry[],
): BreadcrumbEntry[] | null {
  for (const item of items) {
    const current: BreadcrumbEntry = { label: item.label ?? '', path: item.path };
    if (item.path !== undefined && samePath(item.path, targetPath)) {
      return [...ancestors, current];
    }
    if (item.children) {
      const found = findBreadcrumb(item.children, targetPath, [...ancestors, current]);
      if (found) return found;
    }
  }
  return null;
}

function resolveActiveSidenavRaw(
  navigation: ReturnType<typeof useMordocData>['navigation'],
  contentPath: string,
): { sectionLabel: string | null; sectionPath: string | null; sidenav: SidenavConfig } {
  if (navigation.kind === 'sidenav') {
    return { sectionLabel: null, sectionPath: null, sidenav: navigation.sidenav };
  }
  const match = navigation.topnav
    .filter((item) => samePath(contentPath, item.path) || contentPath.startsWith(`${item.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  return {
    sectionLabel: match?.label ?? null,
    sectionPath: match?.path ?? null,
    sidenav: match?.sidenav ?? [],
  };
}

export interface Breadcrumb {
  /** The trail, with the home page first. */
  entries: BreadcrumbEntry[];
  /**
   * Whether the page itself is in the side navigation. When it isn't, the
   * trail has only the home page and the page's top navigation section.
   */
  inNavigation: boolean;
}

/**
 * Gives a function that finds the breadcrumb of any page by its pathname,
 * such as the current page or a search result, so both use one lookup. An
 * `operation` item already has its `path` in the browser, so an API page is
 * found like any page.
 */
export function useBreadcrumbFor(): (pathname: string) => Breadcrumb {
  const { site, navigation, language, translations } = useMordocData();
  const t = useUiStrings();

  return (pathname) => {
    const currentLang = detectCurrentLang(pathname, language, site.defaultLanguage);
    const contentPath = stripLangPrefix(pathname, currentLang, site.defaultLanguage);
    const prefix = buildLangPrefix(currentLang, site.defaultLanguage);

    const { sectionLabel, sectionPath, sidenav } = resolveActiveSidenavRaw(navigation, contentPath);
    const processedSidenav = applyLangToSidenav(
      sidenav,
      prefix,
      currentLang,
      site.defaultLanguage,
      translations,
    );

    const rawBreadcrumb = findBreadcrumb(processedSidenav, pathname, []);
    const resolvedSectionLabel = sectionLabel
      ? resolveLabel(sectionLabel, currentLang, site.defaultLanguage, translations)
      : null;

    return {
      entries: [
        { label: t.breadcrumb.home, path: prefix || '/' },
        ...(resolvedSectionLabel && sectionPath
          ? [{ label: resolvedSectionLabel, path: `${prefix}${sectionPath}` }]
          : []),
        ...(rawBreadcrumb ?? []),
      ],
      inNavigation: rawBreadcrumb !== null,
    };
  };
}

/** The breadcrumb trail of the current page, with the home page first. */
export function useBreadcrumbEntries(): BreadcrumbEntry[] {
  const { pathname } = useLocation();
  return useBreadcrumbFor()(pathname).entries;
}
