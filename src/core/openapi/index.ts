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

/**
 * Entry point for the API reference stages.
 *
 * This module exists so `pipeline.ts` has exactly one thing to import, and
 * so that import can be dynamic: a project without `config/api.yaml` never
 * loads this file, and therefore never loads the OpenAPI library sitting
 * behind it. That gets most of the isolation benefit of shipping the
 * feature as a separate package at none of the cost — no plugin API
 * designed against a sample size of one, no cross-package component
 * registry for the SSG.
 */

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
  /** When true, `flush()` prints full warning detail inline instead of a `--verbose` hint. */
  verbose: boolean;
  /** Validates the enrichment files and the spec descriptions, in the same run as the pages. */
  validator: ContentValidator;
}

export interface RunApiStagesResult {
  operations: OperationView[];
  /** Count of distinct warnings recorded across every stage — lets the CLI print a final tally. */
  warningCount: number;
}

/**
 * Runs stage B, then C and D, then resolves the navigation, then reports.
 * Stage A, loading the specs, ran earlier, in `prepareApiPages`.
 *
 * Diagnostics are collected across every stage and flushed once at the end,
 * so a spec with twenty problems reports all twenty instead of making the
 * author fix and re-run twenty times. `flush()` throws if anything in the
 * hard-failure class was recorded — or, under `strict: true`, if anything at
 * all was.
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

  // Enrichment files that name nothing in the spec. Warn and skip, never
  // fail: an upstream `operationId` rename would otherwise turn docs CI red
  // and block every unrelated deploy until the docs team reconciled
  // filenames they were never told had changed.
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

  // The navigation is compared against the set of operations that exist. If
  // a spec failed to load that set is empty through no fault of the nav, so
  // resolving it would bury the real cause under one unknown-operation error
  // per entry. Report the cause; the nav is checked on the next run.
  if (!diagnostics.hasFailures) {
    applyApiNavigation({ navigation, operations, defaultLanguage, diagnostics });
  }

  const warningCount = diagnostics.flush({ verbose });
  return { operations, warningCount };
}
