/*
 * The types of config/site.json, the main settings of a site.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/** The meta tags for previews on social media, Open Graph and Twitter Card. */
export interface SiteMetadata {
  ogImage?: string;
  ogType?: string;
  twitterCard?: string;
  twitterSite?: string;
}

/** A font, with the file names of its styles in config/assets/fonts/. */
export interface FontConfig {
  /** The font-family name, set on the CSS variable of the font's role. */
  family: string;
  /** A .woff2, .woff or .ttf file. */
  regular?: string;
  /** A .woff2, .woff or .ttf file. */
  italic?: string;
}

/** The site's own fonts by role. A role without a font uses Mordoc's default: Inter for `body`, the system's code font for `code`. */
export interface FontsConfig {
  /** The text of the site, set on `--font-sans`. */
  body?: FontConfig;
  /** Code blocks and inline code, set on `--font-mono`. */
  code?: FontConfig;
}

/** config/site.json. */
export interface SiteConfig {
  name: string;
  description: string;
  /** The full URL of the site, without a slash at the end, such as "https://docs.example.com". */
  baseUrl: string;
  defaultLanguage: string;
  metadata?: SiteMetadata;
  fonts?: FontsConfig;
}
