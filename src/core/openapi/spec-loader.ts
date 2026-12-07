/*
 * Loads, checks and bundles the spec of each API, with the OpenAPI library.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { access } from 'node:fs/promises';
import { join } from 'node:path';
import type { ApiRegistry, OpenApiDocument, ResolvedSpec } from '../../types/api.js';
import type { Diagnostics } from './diagnostics.js';
import { apiRoutePrefix } from './api-paths.js';
import { beginStep } from '../reporter.js';

/** The folder of the specs. */
export const SPEC_DIR = join('api', 'specs');

/**
 * A problem the OpenAPI linter finds. `location[0].pointer` points to the
 * place in the spec, which the author needs to fix it.
 */
interface SpecProblem {
  message: string;
  ruleId: string;
  severity: 'error' | 'warn';
  location: { pointer?: string }[];
}

function formatProblem(specFile: string, problem: SpecProblem): string {
  const pointer = problem.location?.[0]?.pointer;
  const where = pointer ? ` at ${pointer}` : '';
  return `${specFile}${where}: ${problem.message} (${problem.ruleId})`;
}

/**
 * Loads, checks and bundles the spec of each API. It is the only code that
 * uses the OpenAPI library; the stages after it read the spec as plain data.
 *
 * The spec is bundled: `$ref`s to other files are filled in, and `$ref`s
 * within the spec (`#/components/...`) stay. Filling those in too would lose
 * the schema names that `FieldView.schemaRef` links to, and make a recursive
 * schema loop forever.
 *
 * The check uses the `minimal` rules: a spec that isn't valid OpenAPI stops
 * the build, but one without `info.contact` doesn't, because the docs team
 * can't fix the API team's spec.
 */
export async function loadApiSpecs(
  projectRoot: string,
  registry: ApiRegistry,
  diagnostics: Diagnostics,
): Promise<ResolvedSpec[]> {
  // Imported here, so only a site with a spec loads the library. Loading it
  // is the slowest part of the pipeline, about 1.5 seconds, so it is a step
  // of its own instead of a silent pause.
  const loadStep = beginStep('loading OpenAPI validator', { indent: '  ' });
  const { bundle, createConfig, lint } = await import('@redocly/openapi-core');
  const config = await createConfig({ extends: ['minimal'] });
  loadStep.done('loaded OpenAPI validator');

  const specs: ResolvedSpec[] = [];

  for (const entry of registry.entries) {
    const specPath = join(projectRoot, SPEC_DIR, entry.spec);
    // The path in messages, with forward slashes on every system.
    const shownPath = `api/specs/${entry.spec.replaceAll('\\', '/')}`;

    try {
      await access(specPath);
    } catch {
      // Without the spec, there is nothing to build the pages from.
      diagnostics.fail(
        `config/api.yaml: API "${entry.id}" declares spec "${entry.spec}", but ` +
          `${shownPath} does not exist.`,
      );
      continue;
    }

    const specStep = beginStep(`${entry.spec}: linting`, { indent: '  ' });

    // Only the errors: the warnings are about the style of the API, such as
    // "every operation should have security", which the docs team can't fix.
    // With `strict: true`, they would stop the build for nothing.
    const problems = (await lint({ ref: specPath, config })) as unknown as SpecProblem[];
    const errors = problems.filter((p) => p.severity === 'error');
    if (errors.length > 0) {
      specStep.done(`${entry.spec}: lint failed`);
      diagnostics.fail(
        `Spec "${entry.spec}" is not valid OpenAPI:\n` +
          errors.map((p) => `      ${formatProblem(entry.spec, p)}`).join('\n'),
      );
      continue;
    }

    specStep.update(`${entry.spec}: bundling`);
    const result = await bundle({ ref: specPath, config, dereference: false });
    const document = result.bundle.parsed as OpenApiDocument;
    specStep.done(`${entry.spec}: linted · bundled`);

    specs.push({
      id: entry.id,
      routePrefix: apiRoutePrefix(entry),
      filePath: specPath,
      shownPath,
      document,
    });
  }

  return specs;
}
