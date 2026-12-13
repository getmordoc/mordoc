/*
 * Tests the problems `mordoc build` reports for a site, and that a problem
 * stops the build.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build, expectedProblems, sorted, STACK_LINE, testSite } from './test-sites.ts';

test('a site with errors stops the build and reports every problem once', () => {
  const dir = testSite('errors');
  const { exitCode, problems } = build(dir);

  assert.deepEqual(sorted(problems), sorted(expectedProblems(dir)));
  assert.equal(exitCode, 1);
});

test('each path that two things claim is one error, and no page that claims it is built', () => {
  const dir = testSite('duplicate-paths');
  const { exitCode, problems } = build(dir);

  // The links to /setup and /api/shop/create-payment lead to no page, because
  // the pages that claim those paths aren't built; /images is built.
  assert.deepEqual(sorted(problems), sorted(expectedProblems(dir)));
  assert.equal(exitCode, 1);
});

test('an OpenAPI file that cannot be loaded is reported in the list, without a stack', () => {
  const dir = testSite('missing-api');
  const { exitCode, output, problems } = build(dir);

  assert.deepEqual(problems, expectedProblems(dir));
  assert.match(output, /api\/specs\/missing\.yaml does not exist/);
  assert.doesNotMatch(output, STACK_LINE);
  assert.equal(exitCode, 1);
});

test('with --verbose, an error that stops the build has its stack', () => {
  const { exitCode, output } = build(testSite('missing-api'), ['--verbose']);

  assert.match(output, STACK_LINE);
  assert.equal(exitCode, 1);
});

test("an API id, route prefix or operationId that can't make a path stops the build", () => {
  const dir = testSite('api-names');
  const { exitCode, output, problems } = build(dir);

  assert.deepEqual(problems, ['error  API reference build failed:']);
  // The API errors are listed under that problem, each on a line that starts with ✗.
  const apiErrors = output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('✗ '))
    .map((line) => line.slice(2));
  assert.deepEqual(apiErrors, expectedProblems(dir));
  assert.equal(exitCode, 1);
});
