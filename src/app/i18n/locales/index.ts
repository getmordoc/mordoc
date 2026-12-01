/*
 * The languages of Mordoc's own interface.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { UiStrings } from '../types.js';
import { en } from './en.js';
import { es } from './es.js';
import { fr } from './fr.js';
import { de } from './de.js';
import { pt } from './pt.js';
import { ja } from './ja.js';
import { zh } from './zh.js';
import { ko } from './ko.js';
import { it } from './it.js';
import { nl } from './nl.js';
import { ru } from './ru.js';
import { ar } from './ar.js';
import { hi } from './hi.js';

/**
 * The texts of Mordoc's interface by language code. A site can have any
 * language; one not listed here gets the English texts. The site's own
 * labels are translated by the site, with resolveLabel() in lang-utils.ts.
 */
export const locales: Record<string, UiStrings> = {
  en,
  es,
  fr,
  de,
  pt,
  ja,
  zh,
  ko,
  it,
  nl,
  ru,
  ar,
  hi,
};
