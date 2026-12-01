/*
 * The type of the site's favicon and logos, found in config/assets/.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/**
 * The site's favicon and logos, or null when the site has none. The build
 * finds them as file paths and gives them to the browser as `/_assets/` URLs.
 */
export interface ResolvedAssets {
  favicon: string | null;
  logo: string | null;
  /** The logo for dark mode: `logo-dark`, or else the normal logo. */
  logoDark: string | null;
}
