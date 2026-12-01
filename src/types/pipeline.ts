/*
 * The types of what the pipeline gives the build, the dev server and the
 * browser: all data of a site, and the part the browser needs for every page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { SiteConfig } from './site.js';
import type { LanguageConfig } from './language.js';
import type {
  ResolvedTopnavConfig,
  SidenavConfig,
  HeaderLink,
  FooterConfig,
} from './navigation.js';
import type { ResolvedAssets } from './assets.js';
import type { ResolvedFonts } from './fonts.js';
import type { LinkTargets, PageMeta, TransformedPage } from './content.js';
import type { OperationView } from './api.js';

/**
 * The navigation of a site: a top navigation whose sections each have their
 * own side navigation (`topnav`), or one side navigation for the whole site
 * (`sidenav`).
 */
export type NavigationConfig =
  | { kind: 'topnav'; topnav: ResolvedTopnavConfig }
  | { kind: 'sidenav'; sidenav: SidenavConfig };

/**
 * All data of a site: its settings and its pages. The pipeline makes it, and
 * the Vite plugin and the build turn it into modules and HTML. It is plain
 * JSON, so it needs no special handling to pass from Node to the browser.
 */
export interface MordocData {
  site: SiteConfig;
  /** Null for a site without language.json. */
  language: LanguageConfig | null;
  navigation: NavigationConfig;
  assets: ResolvedAssets;
  fonts: ResolvedFonts;
  pages: TransformedPage[];
  /**
   * The API pages, one for each operation in each language. Empty for a site
   * without `config/api.yaml`. They are kept apart from `pages` because they
   * have no Markdoc file, frontmatter or table of contents.
   */
  operations: OperationView[];
  /** The translated navigation labels by language code. Empty for a site with one language. */
  translations: Record<string, Record<string, string>>;
  /** The links of config/navigation/headernav.yaml. Empty without that file. */
  headerLinks: HeaderLink[];
  /** config/navigation/footer.yaml. Null without that file, so the site shows Mordoc's own footer. */
  footer: FooterConfig | null;
  /**
   * The variables of config/variables.yaml, which authors use in pages as
   * `{{ $VAR_NAME }}`. Empty without that file.
   */
  variables: Record<string, unknown>;
  /**
   * What a content link can lead to. It is made in the same run as the pages,
   * so a page saved in the preview is checked against the same pages.
   */
  linkTargets: LinkTargets;
  /**
   * The HTML of config/custom-head.html, added as written to the <head> of
   * every page, after Mordoc's own tags, such as for analytics. Null without
   * that file.
   */
  customHead: string | null;
  /** The number of warnings about the API pages, for the summary the command line prints. */
  apiWarnings: number;
}

/**
 * The part of `MordocData` that every page needs: the settings, the header,
 * the navigation and the footer, but no page content.
 *
 * The content of a page comes from its own module,
 * `virtual:mordoc/page/<routePath>`, in the browser and on the server alike.
 * So the server renders a page from the same data as the browser.
 */
export interface ShellData {
  site: SiteConfig;
  language: LanguageConfig | null;
  navigation: NavigationConfig;
  assets: ResolvedAssets;
  pagesIndex: PageMeta[];
  /** The translated navigation labels by language code. Empty for a site with one language. */
  translations: Record<string, Record<string, string>>;
  /** The links of config/navigation/headernav.yaml. Empty without that file. */
  headerLinks: HeaderLink[];
  /** config/navigation/footer.yaml. Null without that file, so the site shows Mordoc's own footer. */
  footer: FooterConfig | null;
}
