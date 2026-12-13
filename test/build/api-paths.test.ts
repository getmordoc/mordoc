/*
 * Tests the paths of the API pages, and the names they are made of.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  apiRoutePrefix,
  operationRoutePath,
  validateEntryNames,
  validateOperationId,
} from '../../dist/core/openapi/api-paths.js';
import { Diagnostics } from '../../dist/core/openapi/diagnostics.js';

test('the route prefix of an API is lowercase, from its id or as written', () => {
  assert.equal(apiRoutePrefix({ id: 'Shop', spec: 'shop.yaml' }), '/api/shop');
  assert.equal(
    apiRoutePrefix({ id: 'Shop', spec: 'shop.yaml', routePrefix: '/Reference/Payments/' }),
    '/reference/payments',
  );
  assert.equal(
    apiRoutePrefix({ id: 'Shop', spec: 'shop.yaml', routePrefix: 'Reference/Payments' }),
    '/reference/payments',
  );
});

test('the route prefix / puts the API pages at the start of the site', () => {
  assert.equal(apiRoutePrefix({ id: 'shop', spec: 'shop.yaml', routePrefix: '/' }), '');
  assert.equal(
    operationRoutePath(
      apiRoutePrefix({ id: 'shop', spec: 'shop.yaml', routePrefix: '/' }),
      'createPayment',
    ),
    '/create-payment',
  );
});

test('the path of an operation is its route prefix and its operationId in words', () => {
  assert.equal(operationRoutePath('/api/shop', 'createPayment'), '/api/shop/create-payment');
  assert.equal(operationRoutePath('/api/shop', 'getHTTPConfig'), '/api/shop/get-http-config');
  assert.equal(operationRoutePath('/api/shop', 'payments.create'), '/api/shop/payments-create');
});

/** Says whether an API with this id and route prefix is right, and whether an error was recorded. */
function checkEntry(id: string, routePrefix?: string): { valid: boolean; failed: boolean } {
  const diagnostics = new Diagnostics(false);
  const valid = validateEntryNames({ id, spec: 'shop.yaml', routePrefix }, diagnostics);
  return { valid, failed: diagnostics.hasFailures };
}

test('an id and route prefix with the characters of a page name are right', () => {
  for (const [id, routePrefix] of [
    ['shop', undefined],
    ['Shop_2', undefined],
    ['shop', '/'],
    ['shop', '/Reference/payments-v2'],
  ] as const) {
    assert.deepEqual(
      checkEntry(id, routePrefix),
      { valid: true, failed: false },
      `${id} ${routePrefix}`,
    );
  }
});

test('an id or a part of a route prefix that cannot be a part of a path is an error', () => {
  for (const [id, routePrefix] of [
    ['_shop', undefined],
    ['shöp', undefined],
    ['shop', '/my api'],
    ['shop', '/../x'],
    ['shop', '/a//b'],
  ] as const) {
    assert.deepEqual(
      checkEntry(id, routePrefix),
      { valid: false, failed: true },
      `${id} ${routePrefix}`,
    );
  }
});

/** Says whether an operationId is right, and whether an error was recorded. */
function checkOperationId(operationId: string): { valid: boolean; failed: boolean } {
  const diagnostics = new Diagnostics(false);
  const spec = {
    id: 'shop',
    routePrefix: '/api/shop',
    filePath: '',
    shownPath: 'api/specs/shop.yaml',
    document: {},
  };
  const valid = validateOperationId(spec, operationId, 'GET /items', diagnostics);
  return { valid, failed: diagnostics.hasFailures };
}

test('an operationId with letters, digits, hyphens, underscores and dots is right', () => {
  for (const operationId of ['createPayment', 'payments.create', 'get_item-2', '2fa']) {
    assert.deepEqual(checkOperationId(operationId), { valid: true, failed: false }, operationId);
  }
});

test('an operationId that would lose characters in its path, or leave none, is an error', () => {
  for (const operationId of ['支払い作成', 'größe', '__', '.hidden', 'create payment']) {
    assert.deepEqual(checkOperationId(operationId), { valid: false, failed: true }, operationId);
  }
});
