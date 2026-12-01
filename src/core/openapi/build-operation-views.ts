/*
 * Builds the API pages: joins each operation of the specs with its
 * enrichment files and examples into an `OperationView`, in every language.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Config, RenderableTreeNode } from '@markdoc/markdoc';
import type { ContentValidator } from '../content/content-validator.js';
import { CONDITIONAL_BADGE } from './badges.js';
import type {
  ApiPage,
  EnrichmentField,
  ExampleView,
  FieldView,
  OpenApiDocument,
  OperationView,
  ParsedEnrichment,
  ResolvedSpec,
} from '../../types/api.js';
import type { LinkTargets } from '../../types/content.js';
import type { Diagnostics } from './diagnostics.js';
import { buildCurlSample } from './curl-sample.js';
import { enrichmentKey } from './enrichment-parser.js';
import { loadAuthoredExamples, mergeExamples, type AuthoredExample } from './examples.js';
import {
  createApiDescriptionMarkdocConfig,
  isObject,
  makeMarkdownRenderer,
  resolveSchema,
  walkProperties,
  walkSchema,
  type Frame,
  type Schema,
  type WalkOptions,
} from './schema-walk.js';
import { prependLanguage } from '../page-paths.js';
import { operationRoutePath, validateOperationId } from './api-paths.js';

// Like a diagram, an API page is made as plain data in the build, and the
// browser only shows it:
//
//   buildScene(language, content)              → Scene         → <Diagram scene={…} />
//   buildOperationViews(specs, docs, examples) → OperationView → <Operation view={…} />
//
// This file reads the specs as plain data, without the OpenAPI library.

/** The HTTP methods of a path item; its other keys aren't operations. */
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

/** The media types to show first, when a request has more than one. */
const MEDIA_TYPE_PREFERENCE = ['application/json', 'application/x-www-form-urlencoded'];

/** One operation of a spec, as `collectOperations` finds it. */
export interface OperationSource {
  spec: ResolvedSpec;
  operationId: string;
  /** The path of the operation's page in the default language, such as `/api/shop/create-payment`. */
  routePath: string;
  method: string;
  path: string;
  operation: Schema;
  /** The parameters of the path item, which every method of it shares. */
  pathLevelParameters: Schema[];
  /**
   * True for an operation from the spec's `webhooks`, not its `paths`. It has
   * no cURL sample, because the API calls the reader's endpoint, and its page
   * shows a "Webhook" badge.
   */
  isWebhook: boolean;
}

/** A loaded spec with the operations collected from it. */
export interface PreparedSpec {
  spec: ResolvedSpec;
  operations: OperationSource[];
}

// Spec traversal

/**
 * Every operation of a spec, from `paths` and from `webhooks` (OpenAPI 3.1).
 *
 * An operation without an `operationId` is an error: it makes the page's path
 * and names its enrichment file, and a made-up name would change the URL when
 * the spec changes order. `paths` and `webhooks` share one enrichment folder
 * and one navigation, so an `operationId` must be unique across both.
 */
export function collectOperations(spec: ResolvedSpec, diagnostics: Diagnostics): OperationSource[] {
  const out: OperationSource[] = [];
  const seen = new Map<string, string>();

  collectFromItemMap(spec, spec.document.paths, false, out, seen, diagnostics);
  collectFromItemMap(spec, spec.document.webhooks, true, out, seen, diagnostics);

  return out;
}

/**
 * Adds every operation of `paths` or `webhooks` to `out`. Both hold path
 * items; only the messages and `isWebhook` differ.
 */
function collectFromItemMap(
  spec: ResolvedSpec,
  rawMap: unknown,
  isWebhook: boolean,
  out: OperationSource[],
  seen: Map<string, string>,
  diagnostics: Diagnostics,
): void {
  if (!isObject(rawMap)) return;

  for (const [path, rawItem] of Object.entries(rawMap)) {
    if (!isObject(rawItem)) continue;
    const item = resolveSchema(spec.document, rawItem).schema;

    const pathLevelParameters = Array.isArray(item.parameters)
      ? item.parameters.filter(isObject)
      : [];

    for (const method of HTTP_METHODS) {
      const raw = item[method];
      if (!isObject(raw)) continue;
      const operation = raw;

      // A webhook's key is a name, such as "payment.captured", so the
      // messages call it a webhook, not a path.
      const reference = isWebhook
        ? `webhook ${method.toUpperCase()} ${path}`
        : `${method.toUpperCase()} ${path}`;

      const operationId = operation.operationId;
      if (typeof operationId !== 'string' || operationId === '') {
        diagnostics.fail(
          `${spec.id}: ${reference} has no "operationId". ` +
            `Mordoc requires one — it is both the name in the page's path and the name of ` +
            `its enrichment file.`,
        );
        continue;
      }

      if (!validateOperationId(spec, operationId, reference, diagnostics)) continue;

      const previous = seen.get(operationId);
      if (previous) {
        diagnostics.fail(
          `${spec.id}: operationId "${operationId}" is used by both ${previous} and ` +
            `${reference}. Operation ids must be unique.`,
        );
        continue;
      }
      seen.set(operationId, reference);

      out.push({
        spec,
        operationId,
        routePath: operationRoutePath(spec.routePrefix, operationId),
        method,
        path,
        operation,
        pathLevelParameters,
        isWebhook,
      });
    }
  }
}

/** The parameters of the path item and of the operation; the operation's win. */
function effectiveParameters(document: OpenApiDocument, source: OperationSource): Schema[] {
  const own = Array.isArray(source.operation.parameters)
    ? source.operation.parameters.filter(isObject)
    : [];

  const byIdentity = new Map<string, Schema>();
  for (const raw of [...source.pathLevelParameters, ...own]) {
    const parameter = resolveSchema(document, raw).schema;
    const name = parameter.name;
    const location = parameter.in;
    if (typeof name !== 'string' || typeof location !== 'string') continue;
    byIdentity.set(`${location}:${name}`, parameter);
  }
  return [...byIdentity.values()];
}

/** The media type to show, JSON first. */
function pickMediaType(content: unknown): { mediaType: string; media: Schema } | null {
  if (!isObject(content)) return null;
  const available = Object.keys(content);
  if (available.length === 0) return null;

  const chosen =
    MEDIA_TYPE_PREFERENCE.find((type) => available.includes(type)) ??
    available.find((type) => type.endsWith('+json')) ??
    (available[0] as string);

  const media = content[chosen];
  return isObject(media) ? { mediaType: chosen, media } : null;
}

// Parameters

/**
 * The `parameters` as fields. They are named like the fields of a body, by
 * their exact `name`, so the parameters become the `properties` of one object
 * schema, and go through the same code as a body. An object parameter, such
 * as a `deepObject` query parameter, so gets its fields too.
 *
 * A parameter's own `description` and `deprecated` are added after the walk,
 * not to its schema: `resolve()` needs a `$ref` schema as it is, to find
 * `schemaRef`.
 *
 * Two parameters with the same `name` in different places, such as `id` in
 * `path` and `header`, become one field: their paths and anchor ids would be
 * the same anyway.
 */
function buildParameters(opts: WalkOptions, parameters: Schema[]): (FieldView & { in: string })[] {
  const properties: Schema = {};
  const required: string[] = [];
  const locations = new Map<string, string>();
  const descriptionOverrides = new Map<string, string>();
  const deprecatedOverrides = new Set<string>();

  for (const parameter of parameters) {
    const name = parameter.name;
    const location = parameter.in;
    if (typeof name !== 'string' || typeof location !== 'string') continue;

    properties[name] = isObject(parameter.schema) ? (parameter.schema as Schema) : {};
    locations.set(name, location);
    if (parameter.required === true || location === 'path') required.push(name);
    if (typeof parameter.description === 'string')
      descriptionOverrides.set(name, parameter.description);
    if (parameter.deprecated === true) deprecatedOverrides.add(name);
  }

  const synthetic: Schema = { type: 'object', properties, required };
  const frame: Frame = { path: '', schemaName: null, relPath: '', open: new Map() };

  return walkProperties(opts, synthetic, frame).map((field) => {
    const result: FieldView & { in: string } = {
      ...field,
      in: locations.get(field.name) ?? 'query',
    };
    const overrideDescription = descriptionOverrides.get(field.name);
    if (overrideDescription !== undefined) {
      result.description = opts.renderMarkdown(
        overrideDescription,
        `${opts.place}, parameter ${field.name}`,
      );
      result.descriptionSource = 'spec';
    }
    if (deprecatedOverrides.has(field.name)) result.deprecated = true;
    return result;
  });
}

// Enrichment application

/** Every field, also in children and variants, to find one by path or name. */
function flatten(fields: FieldView[]): FieldView[] {
  const out: FieldView[] = [];
  const visit = (list: FieldView[]) => {
    for (const field of list) {
      out.push(field);
      visit(field.children);
      for (const variant of field.variants ?? []) visit(variant.fields);
    }
  };
  visit(fields);
  return out;
}

/**
 * Adds one field of an operation file to its field. A dotted path finds that
 * field; a name alone finds any field with that name. When more than one
 * field matches, it is skipped, because text on the wrong field is worse than
 * none. The warning lists the fields, so the writer can give the full path.
 */
function applyEntry(
  entry: EnrichmentField,
  fields: FieldView[],
  namespace: string,
  filePath: string,
  diagnostics: Diagnostics,
): void {
  const all = flatten(fields);
  let matches = all.filter((f) => f.path === entry.path);
  if (matches.length === 0) {
    matches = all.filter((f) => f.name === entry.path);
  }

  if (matches.length === 0) {
    const valid = all.map((f) => f.path);
    const shown = valid.slice(0, 25).join(', ');
    diagnostics.warn(
      `${filePath}: "${entry.path}" does not match any field in ${namespace} — entry skipped. ` +
        `Valid fields: ${shown}${valid.length > 25 ? `, … (${valid.length} total)` : ''}.`,
    );
    return;
  }

  if (matches.length > 1) {
    diagnostics.warn(
      `${filePath}: "${entry.path}" is ambiguous in ${namespace} — entry skipped. ` +
        `Candidates: ${matches.map((f) => f.path).join(', ')}. Use the full dotted path.`,
    );
    return;
  }

  const field = matches[0] as FieldView;

  if (entry.badge && !field.badges.includes(entry.badge)) {
    field.badges.push(entry.badge);
  }

  if (!entry.body) return;

  if (entry.mode === 'replace') {
    // When the shared text is wrong for this operation, the operation file
    // replaces it.
    field.description = entry.body;
    field.descriptionSource = 'schema-doc';
    field.note = null;
    return;
  }

  // By default, an operation file adds a note: a fact that is true for this
  // operation only. Replacing would make the writer copy the shared text,
  // which then doesn't get its later improvements.
  field.note = entry.body;
}

/** Warns about a `conditional` badge without an explanation. */
function checkConditionalBadges(
  fields: FieldView[],
  operationId: string,
  diagnostics: Diagnostics,
): void {
  for (const field of flatten(fields)) {
    if (!field.badges.includes(CONDITIONAL_BADGE)) continue;
    if (field.description || field.note || field.requiredWhen) continue;
    diagnostics.warn(
      `${operationId}: field "${field.path}" is badged "conditional" but has no description ` +
        `in any layer. A bare "conditional" does not tell an integrator what the condition is.`,
    );
  }
}

// The build

export interface BuildOperationViewsInput {
  projectRoot: string;
  specs: PreparedSpec[];
  /** The parsed enrichment files, by `enrichmentKey()`. */
  apiDocs: Map<string, ParsedEnrichment>;
  languages: string[];
  defaultLanguage: string;
  variables: Record<string, unknown>;
  /** What a link in a description can lead to; the link schemas read it from the variables. */
  linkTargets: LinkTargets;
  /** The API pages that are built: one with a duplicate path isn't. */
  apiPages: ApiPage[];
  diagnostics: Diagnostics;
  /** Validates the descriptions in the spec files, in the same run as the pages. */
  validator: ContentValidator;
}

/**
 * Builds every API page in every language. A field's description is:
 *
 *   - the spec's `description`;
 *   - replaced by `schemas/X.md`, which describes the same field, better;
 *   - with a note from `operations/Y.md` added, for this operation only.
 *
 * Each operation is built once, in the default language. Every other
 * language gets the same page at its own path, as a fallback, like a page
 * without a translation.
 */
export async function buildOperationViews(
  input: BuildOperationViewsInput,
): Promise<OperationView[]> {
  const {
    projectRoot,
    specs,
    apiDocs,
    languages,
    defaultLanguage,
    variables,
    linkTargets,
    apiPages,
    diagnostics,
    validator,
  } = input;
  const builtPaths = new Set(apiPages.map((page) => page.routePath));

  const base = createApiDescriptionMarkdocConfig();
  // `linkTargets` is spread last so a user variable with that name can't
  // replace it, as in `transformContent`.
  const markdocConfig: Config = {
    ...base,
    variables: { ...(base.variables ?? {}), ...variables, linkTargets },
  };

  const views: OperationView[] = [];

  for (const { spec, operations } of specs) {
    const authoredExamples = await loadAuthoredExamples(projectRoot, spec.id, diagnostics);

    // The descriptions of `schemas/*.md`, by schema name and path in the schema.
    const schemaDocs = new Map<string, RenderableTreeNode>();
    for (const parsed of apiDocs.values()) {
      if (parsed.specId !== spec.id || parsed.kind !== 'schema') continue;
      for (const entry of parsed.fields) {
        if (entry.body) schemaDocs.set(`${parsed.target}\u0000${entry.path}`, entry.body);
      }
    }

    const renderMarkdown = makeMarkdownRenderer(markdocConfig, spec, validator);
    const specWalkOptions: Omit<WalkOptions, 'place'> = {
      document: spec.document,
      renderMarkdown,
      lookupSchemaDoc: (schemaName, relPath) =>
        schemaName ? (schemaDocs.get(`${schemaName}\u0000${relPath}`) ?? null) : null,
    };

    for (const source of operations) {
      // Its copies in other languages follow the page in the default
      // language, so an operation without that page has no page at all.
      if (!builtPaths.has(source.routePath)) continue;
      const view = buildOperationView({
        source,
        spec,
        defaultLanguage,
        walkOptions: { ...specWalkOptions, place: `operation ${source.operationId}` },
        apiDocs,
        authored: authoredExamples.get(source.operationId) ?? [],
        diagnostics,
      });
      const languageViews = languages.map((language) =>
        language === defaultLanguage
          ? view
          : {
              ...view,
              language,
              routePath: prependLanguage(view.routePath, language, defaultLanguage),
              isFallback: true,
            },
      );
      views.push(...languageViews.filter((languageView) => builtPaths.has(languageView.routePath)));
    }
  }

  reportDescriptionCoverage(views, diagnostics);
  return views;
}

interface BuildOperationViewInput {
  source: OperationSource;
  spec: ResolvedSpec;
  defaultLanguage: string;
  walkOptions: WalkOptions;
  apiDocs: Map<string, ParsedEnrichment>;
  authored: AuthoredExample[];
  diagnostics: Diagnostics;
}

/** One operation's page in the default language. */
function buildOperationView(input: BuildOperationViewInput): OperationView {
  const { source, spec, defaultLanguage, walkOptions, apiDocs, authored, diagnostics } = input;
  const { document, renderMarkdown } = walkOptions;
  const { operation, operationId, routePath, method, path, isWebhook } = source;

  // parameters
  const parameters = buildParameters(walkOptions, effectiveParameters(document, source));

  // request body
  const rawBody = operation.requestBody;
  const body = isObject(rawBody) ? resolveSchema(document, rawBody).schema : null;
  const requestMedia = body ? pickMediaType(body.content) : null;
  const requestFields =
    requestMedia && isObject(requestMedia.media.schema)
      ? walkSchema(walkOptions, requestMedia.media.schema as Schema)
      : [];

  // responses
  const rawResponses = operation.responses;
  const responses: {
    status: string;
    description: string;
    mediaType: string | null;
    fields: FieldView[];
    media: Schema | null;
  }[] = [];
  if (isObject(rawResponses)) {
    for (const [status, raw] of Object.entries(rawResponses)) {
      if (!isObject(raw)) continue;
      const response = resolveSchema(document, raw).schema;
      const media = pickMediaType(response.content);
      responses.push({
        status,
        // An enrichment file can't change a response's description, only its
        // fields.
        description: typeof response.description === 'string' ? response.description : '',
        mediaType: media?.mediaType ?? null,
        fields:
          media && isObject(media.media.schema)
            ? walkSchema(walkOptions, media.media.schema as Schema)
            : [],
        media: media?.media ?? null,
      });
    }
  }

  // enrichment
  const enrichment = apiDocs.get(enrichmentKey(spec.id, 'operation', operationId));
  const requestSide = [...parameters, ...requestFields];

  if (enrichment) {
    for (const entry of enrichment.fields) {
      // A local, so TypeScript keeps its narrowed type in `find` below.
      const scope = entry.scope;
      if (scope.in === 'request') {
        applyEntry(
          entry,
          requestSide,
          `${operationId} (parameters and request body)`,
          enrichment.filePath,
          diagnostics,
        );
        continue;
      }
      const target = responses.find((r) => r.status === scope.status);
      if (!target) {
        diagnostics.warn(
          `${enrichment.filePath}: {% params in="response" status="${scope.status}" %} — ` +
            `${operationId} declares no ${scope.status} response. Declared: ` +
            `${responses.map((r) => r.status).join(', ') || 'none'}.`,
        );
        continue;
      }
      applyEntry(
        entry,
        target.fields,
        `${operationId} response ${target.status}`,
        enrichment.filePath,
        diagnostics,
      );
    }
  }

  checkConditionalBadges(requestSide, operationId, diagnostics);

  // The operation's text describes the same as the spec's `description`, so
  // it replaces it, as in a schema file. The `summary` stays.
  const specDescription = typeof operation.description === 'string' ? operation.description : null;
  const narrative =
    enrichment?.narrative ??
    (specDescription ? renderMarkdown(specDescription, walkOptions.place) : null);

  // examples and samples
  const examples: ExampleView[] = mergeExamples(
    document,
    requestMedia?.media ?? null,
    responses.map((r) => ({ status: r.status, media: r.media })),
    authored,
  );

  // A sample sends the body of its request example, so each request example
  // has its own sample, which changes with the chosen example. An operation
  // without request examples, such as a GET, gets one sample without a body,
  // with `forExample: ''`; an example's key is never empty.
  const requestExamples = examples.filter((e) => e.kind === 'request');
  const curlSample = (body: unknown, forExample: string) => ({
    language: 'curl',
    label: 'cURL',
    forExample,
    code: buildCurlSample({
      document,
      method,
      path,
      pathParams: parameters.filter((p) => p.in === 'path'),
      queryParams: parameters.filter((p) => p.in === 'query'),
      headerParams: parameters.filter((p) => p.in === 'header'),
      mediaType: requestMedia?.mediaType ?? null,
      body,
    }),
  });
  // The API calls a webhook, so there is no cURL sample; the page shows the
  // examples as JSON.
  const samples = isWebhook
    ? []
    : requestExamples.length > 0
      ? requestExamples.map((example) => curlSample(example.json, example.key))
      : [curlSample(undefined, '')];

  const strip = ({ in: _location, ...field }: FieldView & { in: string }): FieldView => field;
  const groupedParameters = {
    path: parameters.filter((p) => p.in === 'path').map(strip),
    query: parameters.filter((p) => p.in === 'query').map(strip),
    header: parameters.filter((p) => p.in === 'header').map(strip),
    cookie: parameters.filter((p) => p.in === 'cookie').map(strip),
  };

  const view: OperationView = {
    operationId,
    method: method.toUpperCase(),
    path,
    routePath,
    language: defaultLanguage,
    specId: spec.id,
    summary: typeof operation.summary === 'string' ? operation.summary : operationId,
    narrative,
    parameters: groupedParameters,
    requestBody: requestMedia
      ? {
          mediaType: requestMedia.mediaType,
          required: body?.required === true,
          fields: requestFields,
        }
      : null,
    responses: responses.map(({ media: _media, ...rest }) => rest),
    examples,
    samples,
  };

  if (operation.deprecated === true) view.deprecated = true;
  if (isWebhook) view.isWebhook = true;

  return view;
}

/**
 * Warns how many fields show only the spec's text, with one line for each
 * spec, not one for each field, so a large API doesn't hide the other
 * warnings. `descriptionSource` on each field gives the count.
 */
function reportDescriptionCoverage(views: OperationView[], diagnostics: Diagnostics): void {
  const bySpec = new Map<string, { total: number; missing: string[] }>();

  for (const view of views) {
    // A fallback is a copy of the default language's page; counting it would
    // count the same field once for each language.
    if (view.isFallback) continue;

    const stats = bySpec.get(view.specId) ?? { total: 0, missing: [] };
    const fields = flatten([
      ...view.parameters.path,
      ...view.parameters.query,
      ...view.parameters.header,
      ...view.parameters.cookie,
      ...(view.requestBody?.fields ?? []),
      ...view.responses.flatMap((r) => r.fields),
    ]);
    for (const field of fields) {
      stats.total += 1;
      if (!field.description && !field.note) {
        stats.missing.push(`${view.operationId}.${field.path}`);
      }
    }
    bySpec.set(view.specId, stats);
  }

  for (const [specId, stats] of bySpec) {
    if (stats.missing.length === 0 || stats.total === 0) continue;
    const documented = Math.round(((stats.total - stats.missing.length) / stats.total) * 100);
    diagnostics.warn({
      summary:
        `${specId}: ${documented}% of fields documented ` +
        `(${stats.missing.length.toLocaleString('en-US')} of ${stats.total.toLocaleString('en-US')} missing)`,
      detail: stats.missing.map((field) => `  - ${field}`).join('\n'),
    });
  }
}
