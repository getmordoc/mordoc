/*
 * The paths of the API pages, and the names they are made of: the id and
 * route prefix of an API in `config/api.yaml`, and the `operationId` of an
 * operation in its spec.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { slugify } from '../content/slug.js';
import type { ApiRegistryEntry, ResolvedSpec } from '../../types/api.js';
import { isValidName, isValidOperationId, NAME_RULE, OPERATION_ID_RULE } from '../page-paths.js';
import type { Diagnostics } from './diagnostics.js';

/**
 * The route prefix of an API, in lowercase like every path: `/api/<id>`, or
 * its `routePrefix`. `"/"` puts the pages at the start of the site, and
 * `"Reference/Payments"` gives `"/reference/payments"`.
 */
export function apiRoutePrefix(entry: ApiRegistryEntry): string {
  const raw = entry.routePrefix ?? `/api/${entry.id}`;
  const trimmed = raw.replace(/^\.?\/*/, '').replace(/\/+$/, '');
  return trimmed === '' ? '' : `/${trimmed}`.toLowerCase();
}

/**
 * The path of an operation's page in the default language: `/api/shop` and
 * `createPayment` give `/api/shop/create-payment`.
 *
 * An `operationId` is mostly camelCase, so it is split into words first:
 * `slugify()` alone would make `createpayment`. `([a-z0-9])([A-Z])` splits
 * `createPayment`, and `([A-Z]+)([A-Z][a-z])` keeps abbreviations whole, so
 * `getHTTPConfig` becomes `get-http-config`.
 */
export function operationRoutePath(routePrefix: string, operationId: string): string {
  const words = operationId
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
  return `${routePrefix}/${slugify(words)}`;
}

/**
 * Records an error for an id, or a part of a route prefix, that can't be a
 * part of a path, and says whether the entry is right. The id also names the
 * API's folders on disk, `api/examples/<id>/` and `api/enrichment/<id>/`. It
 * is checked first, because the default route prefix is made of it.
 */
export function validateEntryNames(entry: ApiRegistryEntry, diagnostics: Diagnostics): boolean {
  if (!isValidName(entry.id)) {
    diagnostics.fail(`config/api.yaml: the id "${entry.id}" ${NAME_RULE}.`);
    return false;
  }
  const prefix = apiRoutePrefix(entry);
  const parts = prefix === '' ? [] : prefix.slice(1).split('/');
  if (parts.every(isValidName)) return true;
  diagnostics.fail(
    `config/api.yaml: each part of the route prefix "${entry.routePrefix}" of the API ` +
      `"${entry.id}" ${NAME_RULE}.`,
  );
  return false;
}

/**
 * Records an error for an `operationId` that can't make the path of a page,
 * and says whether it is right. `reference` names the operation in the spec,
 * such as `POST /payments`.
 */
export function validateOperationId(
  spec: ResolvedSpec,
  operationId: string,
  reference: string,
  diagnostics: Diagnostics,
): boolean {
  if (isValidOperationId(operationId)) return true;
  diagnostics.fail(
    `${spec.shownPath}: the operationId "${operationId}" of ${reference} ${OPERATION_ID_RULE}.`,
  );
  return false;
}
