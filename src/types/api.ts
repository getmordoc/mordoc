/*
 * The types of the API pages: what the build reads from config/api.yaml, the
 * specs and the enrichment files, and the pages it sends to the browser.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { RenderableTreeNode } from '@markdoc/markdoc';

// The build reads the specs with these types in src/core/openapi/. Only the
// page types at the end (`FieldView`, `OperationView`, …) reach the browser.
// They name no OpenAPI type, so the browser doesn't need the spec library.

// Registry — config/api.yaml

/** One API declared in `config/api.yaml`. */
export interface ApiRegistryEntry {
  /**
   * The name of the API. It names its folders `api/examples/<id>/` and
   * `api/enrichment/<id>/`, and is the default part of its pages' paths, so
   * it may only have characters that fit in a path.
   */
  id: string;
  /** The spec file in `api/specs/`, such as "payments.yaml". */
  spec: string;
  /**
   * The path in front of the API's pages, `/api/<id>` by default. Set it to
   * put the pages elsewhere, such as at the start of the site (`"/"`) or at
   * `"reference/payments"`.
   */
  routePrefix?: string;
}

/**
 * `config/api.yaml`. Mostly a list:
 *
 * ```yaml
 * - id: payments
 *   spec: payments.yaml
 * ```
 *
 * Or an object, to also set `strict`:
 *
 * ```yaml
 * strict: true
 * specs:
 *   - id: payments
 *     ...
 * ```
 */
export interface ApiRegistry {
  /** True makes every warning about the API pages an error that stops the build. False by default. */
  strict: boolean;
  entries: ApiRegistryEntry[];
}

// Stage A — loaded specs

/**
 * An OpenAPI document as plain data. Mordoc reads only the keys it knows, so
 * a full OpenAPI type would add nothing, and would tie the code to the spec
 * library's types.
 */
export type OpenApiDocument = Record<string, unknown>;

/** One API page in one language, as `prepareApiPages` gives it, before it is built. */
export interface ApiPage {
  /** The path of the page, such as `/api/shop/create-payment` or `/de/api/shop/create-payment`. */
  routePath: string;
  language: string;
  /** True for the page in another language, a copy of the one in the default language. */
  isFallback: boolean;
  /** The id of its API in `config/api.yaml`, such as `shop`. */
  apiId: string;
  /** The spec file as the author sees it, such as `api/specs/shop.yaml`. */
  specPath: string;
  operationId: string;
}

/** An API from `config/api.yaml`, with its spec loaded, checked and bundled. */
export interface ResolvedSpec {
  id: string;
  /** `routePrefix`, or else `/api/<id>`, in lowercase, from `apiRoutePrefix` in `api-paths.ts`. */
  routePrefix: string;
  /** The full path of the spec file, for the problems in it. */
  filePath: string;
  /** The spec file as the author sees it in a message, such as `api/specs/shop.yaml`. */
  shownPath: string;
  /**
   * The bundled spec: `$ref`s to other files are filled in, and `$ref`s
   * within the spec (`#/components/...`) stay.
   *
   * Filling those in too would lose the schema names that `FieldView.schemaRef`
   * links to, and would make a recursive schema loop forever. The code that
   * reads the fields follows them, and stops at a loop.
   */
  document: OpenApiDocument;
}

// Stage B — enrichment discovery

/** Which kind of spec object an enrichment file attaches to. */
export type EnrichmentKind = 'operation' | 'schema';

/** An enrichment file in `api/enrichment/<specId>/`. It is written once, in English. */
export interface EnrichmentEntry {
  /** The id of the API the file adds to. */
  specId: string;
  /** From the folder: `operations/` or `schemas/`. */
  kind: EnrichmentKind;
  /** From the filename: the `operationId` or the component schema name. */
  target: string;
  filePath: string;
}

// Stage C — parsed enrichment

/**
 * A badge an author adds to a field: `conditional`, or any other text, shown
 * as written. There is no `deprecated` badge: that comes from the spec's
 * `deprecated: true`.
 */
export type Badge = string;

/** Which namespace of an operation a `{% params %}` block addresses. */
export type ParamsScope =
  /** Parameters and request body together — a bare `{% params %}`. */
  | { in: 'request' }
  /** One response, addressed by status. `status` is required; responses are never implicit. */
  | { in: 'response'; status: string };

/** One `###` entry inside a `{% params %}` block. */
export interface EnrichmentField {
  /** The heading text: a field name or dotted path. An identifier, never prose. */
  path: string;
  /** Which namespace this entry addresses. */
  scope: ParamsScope;
  /**
   * `append` adds a note for this operation under the description; `replace`
   * replaces the description. It is set on the `{% params %}` block. A schema
   * file always replaces.
   */
  mode: 'append' | 'replace';
  /** The badge on the heading, if any. */
  badge: Badge | null;
  /** The text under the heading, in Markdoc like any page. */
  body: RenderableTreeNode | null;
}

/** One enrichment file after parsing. */
export interface ParsedEnrichment {
  specId: string;
  kind: EnrichmentKind;
  target: string;
  filePath: string;
  /**
   * The text outside the `{% params %}` blocks: the introduction of an
   * operation, which replaces the spec's `description`. Always null for a
   * schema file, where every heading is a field.
   */
  narrative: RenderableTreeNode | null;
  fields: EnrichmentField[];
}

// Stage D — the shipped view

/** Where the description of a field comes from. */
export type DescriptionSource = 'spec' | 'schema-doc';

/** A field in the list of fields on an API page. */
export interface FieldView {
  /** The name the spec gives it: "card_token", "Idempotency-Key". */
  name: string;
  /** Dotted path from the namespace root: "billing_address.city". Also the anchor id. */
  path: string;
  /** Rendered type: "string", "object", "array of objects". */
  type: string;
  /** The name of the schema behind the field, when it is a `$ref`. Its type links to it. */
  schemaRef?: string;
  required: boolean;
  /**
   * When the field is required, such as "payment_method is card", shown as
   * "Required when payment_method is card". It comes from the spec's
   * `if`/`then` and `dependentRequired`.
   */
  requiredWhen?: string;
  enum?: string[];
  format?: string;
  default?: unknown;
  deprecated?: boolean;
  /** From the enrichment files; usually empty. */
  badges: Badge[];
  description: RenderableTreeNode | null;
  descriptionSource: DescriptionSource;
  /**
   * A note for this operation, from its enrichment file. A schema file that
   * replaces the description clears it, so a note is shown whenever it is set.
   */
  note: RenderableTreeNode | null;
  children: FieldView[];
  /** `oneOf` / `anyOf` alternatives. */
  variants?: { label: string; fields: FieldView[] }[];
  /**
   * Set when the field's schema is already open higher up: the `path` of that
   * field. The page links back to it instead of opening the schema again, so a
   * schema that refers to itself doesn't go on forever.
   */
  recursiveRef?: string;
}

/** An example request or response. */
export interface ExampleView {
  kind: 'request' | 'response';
  /**
   * The name of the example, such as "card" or "AmazonPay", or the status when
   * the spec has one `example`, or Mordoc made the example. A response's key is
   * unique only with its `status`: 201 and 402 can each have an "AmazonPay".
   */
  key: string;
  /** The key in words: "bank-transfer" becomes "Bank transfer". */
  label: string;
  /** The status of the response the example belongs to. Only for a response. */
  status?: string;
  json: unknown;
}

/**
 * The parameters of a request by their place (`in`), so the page shows Path,
 * Query, Header and Cookie as groups of their own. A place without parameters
 * is empty.
 */
export interface ParameterGroups {
  path: FieldView[];
  query: FieldView[];
  header: FieldView[];
  cookie: FieldView[];
}

/**
 * An API page. Each operation has a page in each language: the text is the
 * same English, but the reader stays in the navigation of their language.
 */
export interface OperationView {
  operationId: string;
  /** In capitals, such as "POST". */
  method: string;
  /**
   * The path in the spec, such as "/payments/{id}". For a webhook, its name in
   * `webhooks`, such as "payment.captured".
   */
  path: string;
  /** The path of the page, with the language in front. */
  routePath: string;
  language: string;
  /**
   * True in every language but the default one. Like a page without a
   * translation, its canonical URL is the default language's page, and it
   * stays out of the sitemap.
   */
  isFallback?: boolean;
  /** The id of the page's API. */
  specId: string;
  /**
   * True for an operation from the spec's `webhooks` (OpenAPI 3.1): the API
   * calls the reader's endpoint, not the other way round. The page works the
   * same, but has no code samples.
   */
  isWebhook?: boolean;
  /** The spec's `summary`: the title of the page, and its label in the navigation without one. */
  summary: string;
  /** The introduction from the enrichment file, or else the spec's `description`. */
  narrative: RenderableTreeNode | null;
  deprecated?: boolean;
  parameters: ParameterGroups;
  requestBody: { mediaType: string; required: boolean; fields: FieldView[] } | null;
  responses: {
    status: string;
    description: string;
    mediaType: string | null;
    fields: FieldView[];
  }[];
  examples: ExampleView[];
  /**
   * A code sample for each language and request example, because a sample
   * sends the body of its example. `forExample` is the request example's
   * `key`, or `''` for an operation without request examples, which has one
   * sample per language.
   */
  samples: { language: string; label: string; forExample: string; code: string }[];
}
