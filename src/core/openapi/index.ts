/*
 * The API stages: prepares the API pages, and builds them from the specs and
 * the enrichment files. `pipeline.ts` imports only this module.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { ApiPage, ApiRegistry, OperationView } from '../../types/api.js';
import type { LinkTargets } from '../../types/content.js';
import type { NavigationConfig } from '../../types/pipeline.js';
import type { ContentValidator } from '../content/content-validator.js';
import { prependLanguage } from '../page-paths.js';
import { Diagnostics } from './diagnostics.js';
import {
  buildOperationViews,
  collectOperations,
  type PreparedSpec,
} from './build-operation-views.js';
import { loadEnrichment } from './enrichment-loader.js';
import { parseApiDocs } from './enrichment-parser.js';
import { applyApiNavigation } from './nav-check.js';
import { validateEntryNames } from './api-paths.js';
import { loadApiSpecs } from './spec-loader.js';

export { loadApiRegistry, API_CONFIG_PATH } from './registry-loader.js';

// `pipeline.ts` imports this one module, dynamically, so a site without
// `config/api.yaml` never loads it, or the OpenAPI library behind it.

/** What the API pages are built from, prepared before the pages are transformed. */
export interface PreparedApis {
  /** Collects the problems of every API stage; `runApiStages` reports them at the end. */
  diagnostics: Diagnostics;
  /** The registry without the APIs whose id or route prefix breaks the rule for names. */
  registry: ApiRegistry;
  /** The specs that loaded, each with its operations. */
  specs: PreparedSpec[];
  /** Each API page in every language. */
  apiPages: ApiPage[];
}

export interface PrepareApiPagesInput {
  projectRoot: string;
  registry: ApiRegistry;
  defaultLanguage: string;
  languages: string[];
}

/**
 * Prepares the API pages, right after the content pages, so every path of the
 * site is known before a link is checked: checks the names that make the
 * paths of the API pages, loads the specs, collects their operations once,
 * and gives each API page in every language, with its path in lowercase.
 *
 * Problems are recorded in the returned `diagnostics`, not thrown, so a spec
 * that can't be loaded doesn't keep the pages from being checked.
 */
export async function prepareApiPages(input: PrepareApiPagesInput): Promise<PreparedApis> {
  const { projectRoot, registry, defaultLanguage, languages } = input;
  const diagnostics = new Diagnostics(registry.strict);

  const validRegistry: ApiRegistry = {
    strict: registry.strict,
    entries: registry.entries.filter((entry) => validateEntryNames(entry, diagnostics)),
  };
  const loaded = await loadApiSpecs(projectRoot, validRegistry, diagnostics);
  const specs = loaded.map((spec) => ({ spec, operations: collectOperations(spec, diagnostics) }));

  const apiPages = specs.flatMap(({ spec, operations }) =>
    operations.flatMap((operation) =>
      languages.map((language) => ({
        routePath: prependLanguage(operation.routePath, language, defaultLanguage),
        language,
        isFallback: language !== defaultLanguage,
        apiId: spec.id,
        specPath: spec.shownPath,
        operationId: operation.operationId,
      })),
    ),
  );

  return { diagnostics, registry: validRegistry, specs, apiPages };
}

export interface RunApiStagesInput {
  projectRoot: string;
  /** The prepared APIs, with only the API pages that are built. */
  prepared: PreparedApis;
  /** Mutated in place: `operation:` references are resolved to routes. */
  navigation: NavigationConfig;
  variables: Record<string, unknown>;
  /** What a link in an API text can lead to. */
  linkTargets: LinkTargets;
  defaultLanguage: string;
  languages: string[];
  /** True shows the detail of each warning, instead of a `--verbose` hint. */
  verbose: boolean;
  /** Validates the enrichment files and the spec descriptions, in the same run as the pages. */
  validator: ContentValidator;
}

export interface RunApiStagesResult {
  operations: OperationView[];
  /** The number of warnings, for the summary the command line prints. */
  warningCount: number;
}

/**
 * Reads the enrichment files, builds the API pages, fills in the navigation,
 * and reports. The specs were loaded before, by `prepareApiPages`. The
 * problems of every stage are printed at the end, so the author sees them all
 * at once; it throws when one of them stops the build.
 */
export async function runApiStages(input: RunApiStagesInput): Promise<RunApiStagesResult> {
  const {
    projectRoot,
    prepared,
    navigation,
    variables,
    linkTargets,
    defaultLanguage,
    languages,
    verbose,
    validator,
  } = input;

  const { diagnostics, registry, specs: preparedSpecs, apiPages } = prepared;
  const specs = preparedSpecs.map(({ spec }) => spec);

  const enrichmentEntries = await loadEnrichment(projectRoot, registry);

  const apiDocs = await parseApiDocs(
    enrichmentEntries,
    variables,
    linkTargets,
    diagnostics,
    validator,
  );

  const operations = await buildOperationViews({
    projectRoot,
    specs: preparedSpecs,
    apiDocs,
    languages,
    defaultLanguage,
    variables,
    linkTargets,
    apiPages,
    diagnostics,
    validator,
  });

  // An enrichment file that names nothing in the spec is a warning, not an
  // error: a renamed `operationId` in another team's spec mustn't stop every
  // build of the docs.
  const knownOperations = new Set(
    preparedSpecs.flatMap(({ spec, operations: collected }) =>
      collected.map((operation) => `${spec.id}/${operation.operationId}`),
    ),
  );
  const knownSchemas = new Set<string>();
  for (const spec of specs) {
    const components = spec.document.components;
    const schemas =
      typeof components === 'object' && components !== null
        ? (components as Record<string, unknown>).schemas
        : undefined;
    if (typeof schemas === 'object' && schemas !== null) {
      for (const name of Object.keys(schemas)) knownSchemas.add(`${spec.id}/${name}`);
    }
  }

  for (const entry of enrichmentEntries) {
    const known =
      entry.kind === 'operation'
        ? knownOperations.has(`${entry.specId}/${entry.target}`)
        : knownSchemas.has(`${entry.specId}/${entry.target}`);
    if (known) continue;
    diagnostics.warn(
      entry.kind === 'operation'
        ? `${entry.filePath}: no operation with operationId "${entry.target}" — file skipped.`
        : `${entry.filePath}: no component schema named "${entry.target}" — file skipped.`,
    );
  }

  // When a spec didn't load, its operations are missing, so every `operation`
  // item would be an error that hides the real cause. The navigation is
  // checked on the next run.
  if (!diagnostics.hasFailures) {
    applyApiNavigation({ navigation, operations, defaultLanguage, diagnostics });
  }

  const warningCount = diagnostics.flush({ verbose });
  return { operations, warningCount };
}
