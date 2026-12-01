/*
 * The type of config/language.json, the optional list of a site's languages.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/**
 * config/language.json. A site with one language doesn't need it. Each
 * language code, such as "en" or "de", has its own folder in content/.
 */
export interface LanguageConfig {
  languages: string[];
}
