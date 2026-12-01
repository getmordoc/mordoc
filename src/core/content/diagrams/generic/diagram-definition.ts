/*
 * What every diagram type has: a parser and a layout.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Scene } from '../../../../types/scene.js';

/**
 * A diagram type. `build-scene.ts` passes what `parse()` gives straight to
 * `computeLayout()`. Each type has its own `Ast`, such as `{ actors, messages }`
 * for a sequence diagram; only the `Scene` is shared.
 */
export interface DiagramDefinition<Ast = unknown> {
  parse(content: string): Ast;
  computeLayout(ast: Ast): Scene;
}
