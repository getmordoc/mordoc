/*
 * The types of the content pages, from their files in content/ to the data a
 * page is rendered from.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Node, RenderableTreeNode } from '@markdoc/markdoc';

/**
 * What a content link can lead to, as plain lists. Made once for each run,
 * after the pages are known.
 */
export interface LinkTargets {
  /**
   * The path of every page, also the fallback pages and the API pages, such
   * as `/guide`, `/de/guide` or `/api/shop/create-payment`.
   */
  pagePaths: string[];
  /** The path of every file in `public`, in its own letter case, such as `/images/Logo.png`. */
  publicFiles: string[];
}

/** A content page, found as a file in content/. */
export interface ContentPage {
  /** The language of the page's folder in content/, such as "en" or "de". */
  language: string;
  /**
   * The path of the page. The default language has no prefix, such as
   * "/overview"; another language has one, such as "/de/overview".
   */
  routePath: string;
  /** The full path of the page's file. */
  filePath: string;
  /** The file as the author sees it in a message, such as `content/en/guide.md`. */
  shownPath: string;
  /**
   * True for a page in another language that has no file of its own, so it
   * shows the file of the default language.
   */
  isFallback?: boolean;
}

/** Every content page, and the languages that have a folder in content/. */
export interface ContentMap {
  /** Sorted by `routePath`, so every run gives the same order. */
  entries: ContentPage[];
  languages: string[];
}

/** The frontmatter of a page. */
export interface Frontmatter {
  title: string;
  description?: string;
  /** `landing` shows the page over the full width, without side navigation and table of contents. */
  layout?: 'landing';
  [key: string]: unknown;
}

/** A heading in the table of contents. */
export interface TocEntry {
  /** The id of the heading, which links to it. */
  id: string;
  title: string;
  /** 2 for an h2, 3 for an h3, and so on. */
  level: number;
}

/**
 * A page after Markdoc has parsed its file. It has no table of contents yet:
 * that is made from the transformed page, so its ids match the rendered
 * headings.
 */
export interface ParsedPage {
  entry: ContentPage;
  frontmatter: Frontmatter;
  ast: Node;
}

/** A page after Markdoc has transformed it, ready to send to the browser. */
export interface TransformedPage {
  entry: ContentPage;
  frontmatter: Frontmatter;
  /** Made from `renderable`, so its ids match the rendered headings. */
  toc: TocEntry[];
  /** The result of `Markdoc.transform()`, always one root node. */
  renderable: RenderableTreeNode;
}

/**
 * What a page is rendered from. Each page has its own module,
 * `virtual:mordoc/page/<routePath>`, which the browser loads only when the
 * reader opens the page.
 */
export interface PageData {
  renderable: RenderableTreeNode;
  frontmatter: Frontmatter;
  toc: TocEntry[];
}

/**
 * Which pages exist, without their content, in `virtual:mordoc/pages-index`.
 * The browser uses it for its routes, the build to know which pages to write,
 * and the language picker to find a page in another language. The labels in
 * the side navigation and breadcrumbs come from the navigation files.
 */
export interface PageMeta {
  routePath: string;
  language: string;
  /** `page` for a content page, shown by `Content`; `operation` for an API page, shown by `Operation`. */
  kind: 'page' | 'operation';
  /** Set when the frontmatter has `layout: landing`. */
  layout?: 'landing';
  /** True for a page in another language that shows the file of the default language. */
  isFallback?: boolean;
}
