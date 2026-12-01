/*
 * The types of the site's own fonts, after the build has found their files.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/**
 * A font from the "fonts" setting in site.json. `regular` and `italic` are
 * file paths in the build and `/_assets/` URLs in the browser, or null when
 * the site has no file for that style.
 */
export interface ResolvedFont {
  /** The font-family name, set on the CSS variable of the font's role. */
  family: string;
  regular: string | null;
  italic: string | null;
}

/** The site's own fonts by role. A role without a font uses Mordoc's default: Inter for `body`, the system's code font for `code`. */
export interface ResolvedFonts {
  body: ResolvedFont | null;
  code: ResolvedFont | null;
}
