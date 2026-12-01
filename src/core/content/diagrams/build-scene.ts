/*
 * Turns the text of a diagram code block into a `Scene`, with the diagram
 * type its language names. It is the only file that knows every type.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Scene } from '../../../types/scene.js';
import type { DiagramDefinition } from './generic/diagram-definition.js';
import * as sequenceDiagram from './sequence-diagram/index.js';

/**
 * The diagram types by their code block language, such as `sequence-diagram`.
 * A new type needs an entry here and its own folder; nothing in `src/app/`
 * changes.
 */
const diagramTypes: Record<string, DiagramDefinition> = {
  'sequence-diagram': sequenceDiagram,
};

/**
 * Parses a diagram and lays it out as a `Scene`, in the build, when the
 * `fence` node transforms it. An unknown type or wrong syntax throws, which
 * stops the build.
 */
export function buildScene(language: string, content: string): Scene {
  const definition = diagramTypes[language];
  if (!definition) {
    throw new Error(
      `Unknown diagram type "${language}". Registered types: ${Object.keys(diagramTypes).join(', ')}`,
    );
  }
  const ast = definition.parse(content);
  return definition.computeLayout(ast);
}
