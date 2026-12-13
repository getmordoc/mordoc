/*
 * Tests the layout of a sequence diagram's actors and their names.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../../dist/core/content/diagrams/sequence-diagram/parser.js';
import { computeLayout } from '../../dist/core/content/diagrams/sequence-diagram/layout.js';
import { theme } from '../../dist/core/content/diagrams/sequence-diagram/theme.js';

const NEW_LINE = '\\n'; // the two characters backslash and n, as an author types them

/** Where the first line of a diagram starts, from the top: the height of its actors' header. */
function lifelineTop(diagram: string): number {
  const scene = computeLayout(parse(diagram));
  for (const primitive of scene.primitives) {
    if (primitive.type === 'line') return primitive.y1;
  }
  throw new Error('The diagram has no line.');
}

/** The lines of text drawn in the header of an actor of a diagram. */
function actorHeaderLines(diagram: string, actorId: string): string[] {
  const scene = computeLayout(parse(diagram));
  for (const primitive of scene.primitives) {
    if (primitive.type !== 'group' || primitive.id !== `actor-${actorId}-header`) continue;
    for (const child of primitive.children) {
      if (child.type === 'text') return child.lines;
    }
  }
  throw new Error(`The diagram has no header text for "${actorId}".`);
}

test('an actor name breaks onto lines at the new line characters', () => {
  const ast = parse(`actor browser as "Merchant client ${NEW_LINE}Browser"\nbrowser -> shop: Hi`);
  assert.deepEqual(ast.actors[0].lines, ['Merchant client', 'Browser']);
});

test('the drawn actor header has no new line characters', () => {
  const lines = actorHeaderLines(
    `actor browser as "Merchant client ${NEW_LINE}Browser"\nbrowser -> shop: Hi`,
    'browser',
  );
  assert.deepEqual(lines, ['Merchant client', 'Browser']);
});

test('a name without new line characters is one line, and an undeclared actor uses its id', () => {
  const ast = parse('actor browser as "Browser"\nbrowser -> shop: Hi');
  assert.deepEqual(ast.actors[0].lines, ['Browser']);
  assert.deepEqual(ast.actors[1].lines, ['shop']);
});

test('the header grows with the longest actor name', () => {
  const one = lifelineTop('a -> b: Hi');
  const two = lifelineTop(`actor a as "One${NEW_LINE}Two"\na -> b: Hi`);
  const three = lifelineTop(`actor a as "One${NEW_LINE}Two${NEW_LINE}Three"\na -> b: Hi`);
  assert.equal(one, theme.headerHeight);
  assert.equal(two, theme.headerHeight + theme.labelLineHeight);
  assert.equal(three, theme.headerHeight + 2 * theme.labelLineHeight);
});
