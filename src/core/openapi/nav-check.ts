/*
 * Fills in the `operation` items of the navigation with the paths of their
 * API pages, and warns about operations the navigation leaves out.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { OperationView } from '../../types/api.js';
import type { SidenavConfig, SidenavItem } from '../../types/navigation.js';
import type { NavigationConfig } from '../../types/pipeline.js';
import type { Diagnostics } from './diagnostics.js';

// The author writes the navigation; the spec adds nothing to it. A `path`
// in the navigation, also to an API page, is checked by `prepareContentLinks`
// with every other content link. Operations come from another team's spec,
// often without the docs team knowing, so an unknown operation is an error
// and an operation the navigation leaves out a warning.

/** Visits every side navigation of the navigation. */
function eachTree(navigation: NavigationConfig, visit: (tree: SidenavConfig) => void): void {
  if (navigation.kind === 'topnav') {
    for (const area of navigation.topnav) visit(area.sidenav);
  } else {
    visit(navigation.sidenav);
  }
}

/** Visits every item of a side navigation, also in its categories. */
function eachItem(tree: SidenavConfig, visit: (item: SidenavItem) => void): void {
  for (const item of tree) {
    visit(item);
    if (item.children) eachItem(item.children, visit);
  }
}

export interface ApiNavigationInput {
  navigation: NavigationConfig;
  /** Every API page, in every language. */
  operations: OperationView[];
  defaultLanguage: string;
  diagnostics: Diagnostics;
}

/**
 * Gives each `operation: createPayment` item the path of its page, in place,
 * and warns about operations without an item. The browser then sees an
 * ordinary `path`. It runs after `loadNavigation`, which knows nothing about
 * specs, so the Vite plugin can still load the navigation on its own.
 */
export function applyApiNavigation(input: ApiNavigationInput): void {
  const { navigation, operations, defaultLanguage, diagnostics } = input;

  const byOperationId = new Map<string, OperationView>();
  for (const view of operations) {
    if (view.language === defaultLanguage) byOperationId.set(view.operationId, view);
  }

  const referenced = new Set<string>();

  // resolve `operation:` into `path`
  eachTree(navigation, (tree) =>
    eachItem(tree, (item) => {
      if (!item.operation) return;
      const view = byOperationId.get(item.operation);
      if (!view) {
        // An error: the operation was renamed or removed, or its path is a
        // duplicate, so the link would be broken.
        diagnostics.fail(
          `Navigation references operation "${item.operation}", which has no page: no ` +
            `registered spec declares it, or its path is a duplicate. Check the ` +
            `operationId, or remove the entry.`,
        );
        return;
      }
      referenced.add(item.operation);
      item.path = view.routePath;
      // Without a label, the item shows the spec's `summary`, which is
      // translated like any label.
      if (!item.label) item.label = view.summary;
    }),
  );

  // coverage — warn
  const uncovered = [...byOperationId.values()].filter(
    (view) => !referenced.has(view.operationId) && !operationRouteIsLinked(view, navigation),
  );

  if (uncovered.length > 0) {
    // A warning, not an error: the page works, can be found by its URL and in
    // search, but has no link. A site with only a spec has no navigation
    // items at all. A team that wants an error sets `strict: true`.
    diagnostics.warn({
      summary: `${uncovered.length} operation(s) reachable only by URL (no nav entry)`,
      detail: uncovered
        .map((view) => `  - operation: ${view.operationId}   # ${view.routePath}`)
        .join('\n'),
    });
  }
}

/** True when an item of the navigation has the `path` of the operation's page. */
function operationRouteIsLinked(view: OperationView, navigation: NavigationConfig): boolean {
  let found = false;
  eachTree(navigation, (tree) =>
    eachItem(tree, (item) => {
      if (item.path === view.routePath) found = true;
    }),
  );
  return found;
}
