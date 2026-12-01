/*
 * The types of the navigation files in config/navigation/: the side
 * navigation, the top navigation, the header links and the footer.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/** An item in the side navigation: a page, a category, or both. */
export interface SidenavItem {
  /**
   * The text in the side navigation. Required, except for an item with
   * `operation`: without a label, it shows the operation's `summary`. Give it
   * a label when the side navigation needs something shorter, such as
   * "Create" for "Create a payment".
   */
  label?: string;
  /** The page of the item. A category without a page of its own has none. */
  path?: string;
  /**
   * An API operation, by its `operationId`, in place of `path`. Once the
   * specs are loaded, the item gets the `path` of the operation's page.
   *
   * The author can copy the `operationId` from the spec instead of working
   * out the page's path, and the path can change without changing the
   * navigation.
   */
  operation?: string;
  /** The items of a category. */
  children?: SidenavItem[];
  /** Whether the category is open when a page loads. The reader can still close it. */
  expanded?: boolean;
}

/** A side navigation file: sidenav.yaml, or a file that topnav.yaml names. */
export type SidenavConfig = SidenavItem[];

/** A section in the top navigation, with its own side navigation. */
export interface TopnavItem {
  label: string;
  /** The path at the start of every page of the section. */
  path: string;
  /** The side navigation file of the section in config/navigation/, such as "payments.yaml". */
  sidenav: string;
}

/** config/navigation/topnav.yaml. */
export type TopnavConfig = TopnavItem[];

/** A section in the top navigation, with its side navigation loaded. */
export interface ResolvedTopnavItem {
  label: string;
  path: string;
  sidenav: SidenavConfig;
  /** The file `sidenav` comes from, such as "payments.yaml", for the errors in it. */
  sidenavSource: string;
}

export type ResolvedTopnavConfig = ResolvedTopnavItem[];

/** A link on the right side of the header. */
export interface HeaderLink {
  label: string;
  /** A path in the site, or the full URL of another site. */
  path: string;
  /**
   * `link` (the default) is plain text, `primary` a filled button, and
   * `secondary` an outlined button.
   */
  variant?: 'link' | 'primary' | 'secondary';
}

/** config/navigation/headernav.yaml. */
export type HeaderLinksConfig = HeaderLink[];

/**
 * A line of text in the footer, with links written as `[text](url)`. A link
 * to another site opens in a new tab. The line is translated like a label in
 * the navigation, with the whole line as the key in
 * config/navigation/translations/<lang>.yaml.
 */
export type FooterLine = string;

/**
 * config/navigation/footer.yaml: up to three columns of lines. The columns
 * are named `start`, `center` and `end`, not left and right, so they also fit
 * languages that are written from right to left.
 *
 * A site without footer.yaml shows Mordoc's own footer. A footer.yaml without
 * lines shows no footer.
 */
export interface FooterConfig {
  start?: FooterLine[];
  center?: FooterLine[];
  end?: FooterLine[];
}
