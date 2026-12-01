/*
 * Gives the texts of Mordoc's interface in the current page's language.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useLocation } from 'react-router';
import { useMordocData } from '../data-context.js';
import { detectCurrentLang } from '../lang-utils.js';
import { locales } from './locales/index.js';
import type { UiStrings } from './types.js';

/**
 * The texts of Mordoc's own interface, such as the search and the labels for
 * screen readers, in the current page's language, or in English for a
 * language Mordoc doesn't have.
 */
export function useUiStrings(): UiStrings {
  const { site, language } = useMordocData();
  const { pathname } = useLocation();
  const currentLang = detectCurrentLang(pathname, language, site.defaultLanguage);
  return locales[currentLang] ?? locales.en;
}
