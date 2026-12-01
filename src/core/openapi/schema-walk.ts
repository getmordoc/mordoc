/*
 * Turns the schemas of a bundled spec into the fields of an API page: their
 * paths, types, required rules, values and descriptions.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import Markdoc from '@markdoc/markdoc';
import type { Config, RenderableTreeNode } from '@markdoc/markdoc';
import { createArticleMarkdocConfig } from '../content/schema/index.js';
import { createSlugger } from '../content/slug.js';
import type { ContentValidator } from '../content/content-validator.js';
import type {
  DescriptionSource,
  FieldView,
  OpenApiDocument,
  ResolvedSpec,
} from '../../types/api.js';

// Everything about a field's shape comes from the spec, not the enrichment
// files, so a site with only a spec still gets complete API pages.
//
// The `$ref`s within the spec (`#/components/...`) are followed here, not by
// the spec library: `schemaRef` needs the schema's name at each step, and a
// recursive schema must stop at its loop.

/** A schema object as it appears in a bundled document. */
type Schema = Record<string, unknown>;

/** Finds a description written in `schemas/<Name>.md`. */
export type SchemaDocLookup = (
  schemaName: string | null,
  relPath: string,
) => RenderableTreeNode | null;

/**
 * Renders a spec's `description` with Markdoc, so its text looks like the
 * rest of the site. `place` says where it is, such as
 * `operation createPayment`, for its problems.
 */
type MarkdownRenderer = (markdown: string, place: string) => RenderableTreeNode | null;

interface WalkOptions {
  document: OpenApiDocument;
  renderMarkdown: MarkdownRenderer;
  lookupSchemaDoc: SchemaDocLookup;
  /** The operation whose fields are walked, such as `operation createPayment`, for the place of a description. */
  place: string;
}

interface Frame {
  /** The dotted path from the start of the fields, which is also the anchor id. */
  path: string;
  /** The named schema the field is in, or null in a schema without a name. */
  schemaName: string | null;
  /** The dotted path in `schemaName`, which `schemas/X.md` uses to name fields. */
  relPath: string;
  /** The `$ref`s open on this branch, with the path of the field that opened each. */
  open: Map<string, string>;
}

function isObject(value: unknown): value is Schema {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function joinPath(prefix: string, name: string): string {
  return prefix === '' ? name : `${prefix}.${name}`;
}

/**
 * The Markdoc config for the descriptions in OpenAPI files: the article
 * config, except that a code block shows exactly what is in it. The
 * descriptions are CommonMark from the API's own files, not Markdoc written
 * for the site, so their code blocks are not processed unless a description
 * says `{% process=true %}`.
 */
export function createApiDescriptionMarkdocConfig(): Config {
  const base = createArticleMarkdocConfig();
  const fence = base.nodes?.fence ?? {};
  return {
    ...base,
    nodes: {
      ...base.nodes,
      fence: {
        ...fence,
        attributes: { ...fence.attributes, process: { type: Boolean, default: false } },
      },
    },
  };
}

/**
 * Makes the renderer of the descriptions in one spec file. A description is
 * CommonMark, by the OpenAPI specification, so a list or link in it shows as
 * one, and it is validated like a page. A field of a named schema shows on
 * every operation that uses it, so each description is validated once in
 * each place, and its problems are listed once.
 */
export function makeMarkdownRenderer(
  config: Config,
  spec: ResolvedSpec,
  validator: ContentValidator,
): MarkdownRenderer {
  const validated = new Set<string>();
  return (markdown, place) => {
    if (typeof markdown !== 'string' || markdown.trim() === '') return null;
    const ast = Markdoc.parse(markdown);
    const key = `${place}\u0000${markdown}`;
    if (!validated.has(key)) {
      validated.add(key);
      validator.validateSpecDescription(ast, config, spec.filePath, place);
    }
    const scoped: Config = {
      ...config,
      variables: { ...(config.variables ?? {}), slugger: createSlugger() },
    };
    const rendered = Markdoc.transform(ast, scoped);
    if (Array.isArray(rendered))
      return rendered.length > 0 ? (rendered[0] as RenderableTreeNode) : null;
    return rendered;
  };
}

// $ref resolution

/** Follows a `$ref` within the spec, such as `#/components/schemas/Address`. */
function resolvePointer(document: OpenApiDocument, pointer: string): Schema | null {
  if (!pointer.startsWith('#/')) return null;
  const segments = pointer
    .slice(2)
    .split('/')
    .map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'));

  let current: unknown = document;
  for (const segment of segments) {
    if (!isObject(current)) return null;
    current = current[segment];
  }
  return isObject(current) ? current : null;
}

/** The schema name at the end of a `$ref`, when it names a schema. */
function componentName(pointer: string): string | null {
  const match = /^#\/components\/schemas\/(.+)$/.exec(pointer);
  return match ? (match[1] as string).replace(/~1/g, '/').replace(/~0/g, '~') : null;
}

interface Resolved {
  schema: Schema;
  /** The schema name, when a `$ref` to a named schema led to it. */
  name: string | null;
  /** The `$ref` followed, to find loops. Null for a schema without a name. */
  pointer: string | null;
}

/**
 * Follows `$ref`s until a schema without one, with the last name it passed.
 * `A → B → C` gives C, with C's name, which the reader would click.
 */
function resolve(document: OpenApiDocument, schema: Schema): Resolved {
  let current = schema;
  let name: string | null = null;
  let pointer: string | null = null;
  const seen = new Set<string>();

  while (typeof current.$ref === 'string') {
    const ref = current.$ref;
    if (seen.has(ref)) break;
    seen.add(ref);
    const target = resolvePointer(document, ref);
    if (!target) break;
    pointer = ref;
    name = componentName(ref) ?? name;
    current = target;
  }

  return { schema: current, name, pointer };
}

// allOf merging

/**
 * Merges `allOf` into one schema, so a field from a shared base stands in the
 * same list as the others. The outer schema's properties win; `required`,
 * `dependentRequired` and `if`/`then` are added together, so a rule of a base
 * still applies.
 */
function mergeAllOf(document: OpenApiDocument, schema: Schema): Schema {
  const allOf = schema.allOf;
  if (!Array.isArray(allOf)) return schema;

  const properties: Schema = {};
  const required = new Set<string>();
  const dependentRequired: Schema = {};
  const conditionals: Schema[] = [];
  const merged: Schema = { ...schema };
  delete merged.allOf;

  const absorb = (part: Schema) => {
    const flattened = mergeAllOf(document, part);
    if (isObject(flattened.properties)) {
      Object.assign(properties, flattened.properties);
    }
    if (Array.isArray(flattened.required)) {
      for (const name of flattened.required) {
        if (typeof name === 'string') required.add(name);
      }
    }
    if (isObject(flattened.dependentRequired)) {
      Object.assign(dependentRequired, flattened.dependentRequired);
    }
    if (isObject(flattened.if)) conditionals.push(flattened);
    for (const key of ['type', 'description', 'title', 'format'] as const) {
      if (merged[key] === undefined && flattened[key] !== undefined) {
        merged[key] = flattened[key];
      }
    }
  };

  for (const part of allOf) {
    if (!isObject(part)) continue;
    absorb(resolve(document, part).schema);
  }
  // The outer schema's own keys come last, so they win.
  absorb({ ...schema, allOf: undefined });

  if (Object.keys(properties).length > 0) merged.properties = properties;
  if (required.size > 0) merged.required = [...required];
  if (Object.keys(dependentRequired).length > 0) merged.dependentRequired = dependentRequired;
  if (conditionals.length > 0) merged.__conditionals = conditionals;

  return merged;
}

// Derived conditions

/**
 * An `if` in words: `{ properties: { payment_method: { const: card } } }`
 * becomes "payment_method is card".
 */
function describeCondition(ifSchema: Schema): string | null {
  const properties = ifSchema.properties;
  if (!isObject(properties)) return null;

  const clauses: string[] = [];
  for (const [name, raw] of Object.entries(properties)) {
    if (!isObject(raw)) continue;
    if (raw.const !== undefined) {
      clauses.push(`${name} is ${String(raw.const)}`);
    } else if (Array.isArray(raw.enum)) {
      const values = raw.enum.map((v) => String(v));
      clauses.push(
        values.length === 1 ? `${name} is ${values[0]}` : `${name} is one of ${values.join(', ')}`,
      );
    }
  }
  return clauses.length > 0 ? clauses.join(' and ') : null;
}

/**
 * When each field of an object schema is required, from the two places JSON
 * Schema 2020-12 can say so: `if`/`then` and `dependentRequired`. A rule the
 * schema can't express gets the `conditional` badge in an enrichment file
 * instead.
 */
function deriveConditions(schema: Schema): Map<string, string> {
  const out = new Map<string, string>();

  const applyIfThen = (host: Schema) => {
    const ifSchema = host.if;
    const thenSchema = host.then;
    if (!isObject(ifSchema) || !isObject(thenSchema)) return;
    const condition = describeCondition(ifSchema);
    if (!condition) return;
    const required = thenSchema.required;
    if (!Array.isArray(required)) return;
    for (const name of required) {
      if (typeof name === 'string' && !out.has(name)) out.set(name, condition);
    }
  };

  applyIfThen(schema);
  const nested = schema.__conditionals;
  if (Array.isArray(nested)) {
    for (const host of nested) {
      if (isObject(host)) applyIfThen(host);
    }
  }

  const dependent = schema.dependentRequired;
  if (isObject(dependent)) {
    for (const [trigger, names] of Object.entries(dependent)) {
      if (!Array.isArray(names)) continue;
      for (const name of names) {
        if (typeof name === 'string' && !out.has(name)) {
          out.set(name, `${trigger} is present`);
        }
      }
    }
  }

  return out;
}

// Type naming

/**
 * The plural of a type in an array. Each word `typeName` gives ("object",
 * "string", "number", …) takes an "s". "array of …" stays as it is, so a
 * nested array reads "array of array of strings".
 */
function pluralize(word: string): string {
  return word.includes(' ') ? word : `${word}s`;
}

/** The type of a schema in words: "string", "object", "array of strings". */
function typeName(document: OpenApiDocument, schema: Schema, refName: string | null): string {
  const rawType = schema.type;
  const type = Array.isArray(rawType)
    ? (rawType.filter((t) => t !== 'null').map(String)[0] ?? 'null')
    : typeof rawType === 'string'
      ? rawType
      : null;

  if (type === 'array') {
    const items = schema.items;
    if (isObject(items)) {
      const resolvedItems = resolve(document, items);
      // `refName: null`, also for a named `$ref`: `schemaRef` already links
      // to the schema, and its name in the type too would show it twice, as
      // "array<Money> <Money>".
      const inner = typeName(document, mergeAllOf(document, resolvedItems.schema), null);
      return `array of ${pluralize(inner)}`;
    }
    return 'array';
  }

  if (type) return type;
  if (refName) return 'object';
  if (isObject(schema.properties)) return 'object';
  if (Array.isArray(schema.oneOf) || Array.isArray(schema.anyOf)) return 'oneOf';
  return 'any';
}

/** The schema name the type links to, also for an array of it. */
function linkTarget(
  document: OpenApiDocument,
  schema: Schema,
  refName: string | null,
): string | undefined {
  if (refName) return refName;
  const items = schema.items;
  if (isObject(items)) {
    const resolvedItems = resolve(document, items);
    if (resolvedItems.name) return resolvedItems.name;
  }
  return undefined;
}

// The walk

/** The description of a field: from its schema file, or else from the spec. */
function resolveDescription(
  opts: WalkOptions,
  schema: Schema,
  schemaName: string | null,
  relPath: string,
  path: string,
): { description: RenderableTreeNode | null; source: DescriptionSource } {
  const authored = opts.lookupSchemaDoc(schemaName, relPath);
  if (authored) return { description: authored, source: 'schema-doc' };

  const raw = schema.description;
  // A field of a named schema is placed by its schema, which every operation
  // that uses it shares; any other field by its operation.
  const place = schemaName
    ? `schema ${schemaName}, field ${relPath}`
    : `${opts.place}, field ${path}`;
  return {
    description: typeof raw === 'string' ? opts.renderMarkdown(raw, place) : null,
    source: 'spec',
  };
}

/**
 * One field, with its fields. A field is found in three ways:
 *
 * - By its parent schema's name and its own name: `### billing_address` in
 *   `PaymentCreate.md` describes it.
 * - For its own fields, by the schema it refers to: `### country` in
 *   `Address.md` describes `billing_address.country` and
 *   `shipping_address.country` at once.
 * - By `path`, its place in the operation, which an operation file and the
 *   anchor id use.
 */
function buildField(
  opts: WalkOptions,
  name: string,
  rawSchema: Schema,
  parent: Frame,
  required: boolean,
  requiredWhen: string | undefined,
): FieldView {
  const resolved = resolve(opts.document, rawSchema);
  const path = joinPath(parent.path, name);
  const merged = mergeAllOf(opts.document, resolved.schema);

  // An array's children are the fields of its items, so its item schema
  // counts for them, also to find a loop: the array itself has no `$ref`, so
  // `children: array<Node>` would otherwise go on forever.
  const isArray = merged.type === 'array' && isObject(merged.items);
  const content = isArray
    ? resolve(opts.document, merged.items as Schema)
    : { schema: merged, name: resolved.name, pointer: resolved.pointer };
  const contentSchema = isArray ? mergeAllOf(opts.document, content.schema) : merged;

  const { description, source } = resolveDescription(
    opts,
    merged,
    parent.schemaName,
    joinPath(parent.relPath, name),
    path,
  );

  const field: FieldView = {
    name,
    path,
    type: typeName(opts.document, merged, resolved.name),
    required,
    badges: [],
    description,
    descriptionSource: source,
    note: null,
    children: [],
  };

  const ref = linkTarget(opts.document, merged, resolved.name);
  if (ref) field.schemaRef = ref;
  if (requiredWhen) field.requiredWhen = requiredWhen;
  if (Array.isArray(merged.enum)) field.enum = merged.enum.map((v) => String(v));
  if (typeof merged.format === 'string') field.format = merged.format;
  if (merged.default !== undefined) field.default = merged.default;
  if (merged.deprecated === true) field.deprecated = true;

  // A `$ref` already open on this branch refers back to itself: link to that
  // field instead of opening the schema again.
  if (content.pointer !== null) {
    const ancestor = parent.open.get(content.pointer);
    if (ancestor !== undefined) {
      field.recursiveRef = ancestor;
      return field;
    }
  }

  const open = new Map(parent.open);
  if (content.pointer !== null) open.set(content.pointer, path);

  // The path of an array's item has no `[]`: a writer names it
  // `line_items.sku`.
  const childFrame: Frame = {
    path,
    schemaName: content.name ?? parent.schemaName,
    relPath: content.name ? '' : joinPath(parent.relPath, name),
    open,
  };

  field.children = walkProperties(opts, contentSchema, childFrame);

  const variants = buildVariants(opts, contentSchema, childFrame);
  if (variants) field.variants = variants;

  return field;
}

/** The `oneOf` or `anyOf` choices, each as a named list of fields. */
function buildVariants(
  opts: WalkOptions,
  schema: Schema,
  frame: Frame,
): { label: string; fields: FieldView[] }[] | undefined {
  const raw = schema.oneOf ?? schema.anyOf;
  if (!Array.isArray(raw) || raw.length === 0) return undefined;

  const variants: { label: string; fields: FieldView[] }[] = [];
  for (const [index, member] of raw.entries()) {
    if (!isObject(member)) continue;
    const resolved = resolve(opts.document, member);
    const merged = mergeAllOf(opts.document, resolved.schema);
    const label =
      resolved.name ?? (typeof merged.title === 'string' ? merged.title : `Option ${index + 1}`);
    const variantFrame: Frame = {
      ...frame,
      schemaName: resolved.name ?? frame.schemaName,
      relPath: resolved.name ? '' : frame.relPath,
    };
    variants.push({ label, fields: walkProperties(opts, merged, variantFrame) });
  }
  return variants.length > 0 ? variants : undefined;
}

/** The `properties` of an object schema as fields, in their order. */
export function walkProperties(opts: WalkOptions, schema: Schema, frame: Frame): FieldView[] {
  const properties = schema.properties;
  if (!isObject(properties)) return [];

  const required = new Set(
    Array.isArray(schema.required)
      ? schema.required.filter((n): n is string => typeof n === 'string')
      : [],
  );
  const conditions = deriveConditions(schema);

  const fields: FieldView[] = [];
  for (const [name, raw] of Object.entries(properties)) {
    if (!isObject(raw)) continue;
    fields.push(buildField(opts, name, raw, frame, required.has(name), conditions.get(name)));
  }
  return fields;
}

/** The fields of a schema, such as the body of a request or response. */
export function walkSchema(opts: WalkOptions, rawSchema: Schema): FieldView[] {
  const resolved = resolve(opts.document, rawSchema);
  const merged = mergeAllOf(opts.document, resolved.schema);
  const frame: Frame = {
    path: '',
    schemaName: resolved.name,
    relPath: '',
    open: resolved.pointer ? new Map([[resolved.pointer, '']]) : new Map(),
  };

  const fields = walkProperties(opts, merged, frame);
  if (fields.length > 0) return fields;

  // A body that is only a `oneOf` has no properties: its choices become one
  // field, so the body is still shown.
  const variants = buildVariants(opts, merged, frame);
  if (!variants) return [];
  return [
    {
      name: 'body',
      path: 'body',
      type: typeName(opts.document, merged, resolved.name),
      required: true,
      badges: [],
      description: null,
      descriptionSource: 'spec',
      note: null,
      children: [],
      variants,
    },
  ];
}

export { resolve as resolveSchema, mergeAllOf, isObject, typeName };
export type { Schema, WalkOptions, Frame };
