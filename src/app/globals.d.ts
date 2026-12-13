/*
 * The types of the browser's globals, such as Pagefind's search.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

// This file has no import or export, so its `declare module` statements
// count everywhere; `import('...')` types work without one.

interface Window {
  __staticRouterHydrationData?: import('react-router').HydrationState;
}

/** A result of `pagefind.search()`. */
interface PagefindSearchResult {
  id: string;
  data: () => Promise<PagefindSearchResultData>;
}

interface PagefindSearchResultData {
  url: string;
  excerpt: string;
  meta: { title?: string; [key: string]: string | undefined };
  /** The page's matches by heading; see PagefindSubResult. */
  sub_results?: PagefindSubResult[];
}

interface PagefindWeightedLocation {
  weight: number;
  balanced_score: number;
  location: number;
}

/**
 * The matches of a page under one heading. Pagefind splits a page at its
 * h1 to h6 that have an `id`, not at other elements with an `id`. Only a
 * part that starts at such a heading has an `anchor`; the top of the page,
 * with the title's h1 without an `id` and the text before the first heading,
 * has none, and no `#fragment` in its `url`.
 */
interface PagefindSubResult {
  title: string;
  url: string;
  excerpt: string;
  anchor?: {
    element: string;
    id: string;
    text: string;
    location: number;
  };
  weighted_locations?: PagefindWeightedLocation[];
}

/** Pagefind's script in the browser, `/pagefind[-lang]/pagefind.js`. */
interface PagefindAPI {
  init?: () => Promise<void>;
  search: (query: string) => Promise<{ results: PagefindSearchResult[] }>;
  /** Frees the index, before switching to another language's index. */
  destroy?: () => Promise<void>;
}

declare module '*.css' {
  const styles: Record<string, string>;
  export default styles;
}

declare module '*.module.css' {
  const styles: Record<string, string>;
  export default styles;
}
