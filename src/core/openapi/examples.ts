/*
 * The example requests and responses of an API page: made from the schema,
 * taken from the spec, and read from `api/examples/`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ExampleView, OpenApiDocument } from '../../types/api.js';
import type { Diagnostics } from './diagnostics.js';
import { isObject, mergeAllOf, resolveSchema, type Schema } from './schema-walk.js';

/** The key of an example in words: `bank-transfer` becomes "Bank transfer", `402-declined` "402 declined". */
function humanizeKey(key: string): string {
  const words = key.replace(/[-_.]+/g, ' ').trim();
  if (words === '') return key;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The folder of the examples an author writes. */
export const EXAMPLES_DIR = join('api', 'examples');

// The examples are the same in every language: translating the names and
// values of a request would give one that doesn't work.

// Synthesis

/**
 * A value made from the schema alone, so an API page shows an example even
 * when nobody wrote one. The schema's own `example`, `examples[0]`, `default`
 * or first `enum` value comes first; only without those, a placeholder from
 * `type` and `format`.
 *
 * `open` holds the schemas already being made, so a schema that refers to
 * itself gives null the second time instead of going on forever.
 */
function synthesize(
  document: OpenApiDocument,
  rawSchema: Schema,
  open: Set<string>,
  depth = 0,
): unknown {
  const resolved = resolveSchema(document, rawSchema);
  if (resolved.pointer !== null && open.has(resolved.pointer)) return null;
  if (depth > 8) return null;

  const schema = mergeAllOf(document, resolved.schema);

  if (schema.example !== undefined) return schema.example;
  if (Array.isArray(schema.examples) && schema.examples.length > 0) {
    return schema.examples[0];
  }
  if (schema.default !== undefined) return schema.default;
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return schema.enum[0];
  if (schema.const !== undefined) return schema.const;

  const nextOpen = new Set(open);
  if (resolved.pointer !== null) nextOpen.add(resolved.pointer);

  const alternatives = schema.oneOf ?? schema.anyOf;
  if (Array.isArray(alternatives) && alternatives.length > 0 && isObject(alternatives[0])) {
    return synthesize(document, alternatives[0] as Schema, nextOpen, depth + 1);
  }

  const rawType = schema.type;
  const type = Array.isArray(rawType)
    ? rawType.filter((t) => t !== 'null').map(String)[0]
    : typeof rawType === 'string'
      ? rawType
      : isObject(schema.properties)
        ? 'object'
        : undefined;

  switch (type) {
    case 'object': {
      const properties = schema.properties;
      if (!isObject(properties)) return {};
      const out: Record<string, unknown> = {};
      for (const [name, raw] of Object.entries(properties)) {
        if (!isObject(raw)) continue;
        out[name] = synthesize(document, raw, nextOpen, depth + 1);
      }
      return out;
    }
    case 'array': {
      const items = schema.items;
      if (!isObject(items)) return [];
      return [synthesize(document, items, nextOpen, depth + 1)];
    }
    case 'integer':
      return 0;
    case 'number':
      return 0;
    case 'boolean':
      return true;
    case 'null':
      return null;
    // 'string', and a schema without a known type.
    default:
      return placeholderString(schema);
  }
}

/** A likely text for a schema without an example, by its `format`. */
function placeholderString(schema: Schema): string {
  switch (schema.format) {
    case 'date-time':
      return '2024-01-01T00:00:00Z';
    case 'date':
      return '2024-01-01';
    case 'email':
      return 'user@example.com';
    case 'uri':
    case 'url':
      return 'https://example.com';
    case 'uuid':
      return '00000000-0000-0000-0000-000000000000';
    case 'byte':
      return 'ZXhhbXBsZQ==';
    default:
      return 'string';
  }
}

/** A value made from the schema, for one schema. */
export function synthesizeExample(document: OpenApiDocument, schema: Schema): unknown {
  return synthesize(document, schema, new Set());
}

// Authored examples

/** An example file in `api/examples/`. */
interface AuthoredExample {
  kind: 'request' | 'response';
  key: string;
  json: unknown;
}

/**
 * Reads `api/examples/<specId>/<operationId>/*.json`, once for every
 * language. The file name says what it is: `request.<case>.json` for a
 * request, `response.<status>[-suffix].json` for a response. An example
 * belongs to one operation, so each operation has a folder.
 */
export async function loadAuthoredExamples(
  projectRoot: string,
  specId: string,
  diagnostics: Diagnostics,
): Promise<Map<string, AuthoredExample[]>> {
  const root = join(projectRoot, EXAMPLES_DIR, specId);
  const byOperation = new Map<string, AuthoredExample[]>();

  let operationDirs: string[];
  try {
    const entries = await readdir(root, { withFileTypes: true });
    operationDirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch (err) {
    // A site without examples has no folder, which is normal.
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      diagnostics.warn(`Failed to read ${join(EXAMPLES_DIR, specId)}: ${(err as Error).message}`);
    }
    return byOperation;
  }

  for (const operationId of operationDirs) {
    const dir = join(root, operationId);
    const files = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith('.json'));
    const examples: AuthoredExample[] = [];

    for (const file of files) {
      const match = /^(request|response)\.(.+)\.json$/i.exec(file);
      if (!match) {
        diagnostics.warn(
          `${join(EXAMPLES_DIR, specId, operationId, file)}: filename must be ` +
            `"request.<case>.json" or "response.<status>.json" — skipped.`,
        );
        continue;
      }

      let json: unknown;
      try {
        json = JSON.parse(await readFile(join(dir, file), 'utf-8'));
      } catch (err) {
        diagnostics.warn(
          `${join(EXAMPLES_DIR, specId, operationId, file)}: invalid JSON — ` +
            `${(err as Error).message} — skipped.`,
        );
        continue;
      }

      examples.push({
        kind: (match[1] as string).toLowerCase() as 'request' | 'response',
        key: match[2] as string,
        json,
      });
    }

    if (examples.length > 0) byOperation.set(operationId, examples);
  }

  return byOperation;
}

// Merge

/**
 * The `examples`, and the one `example`, of a media type. An example's `key`
 * is its name, such as "AmazonPay", so a response's `status` goes in a field
 * of its own: two responses can each have an example with the same name.
 */
function specExamples(
  mediaType: Schema | null,
  kind: 'request' | 'response',
  status?: string,
): ExampleView[] {
  if (!mediaType) return [];
  const out: ExampleView[] = [];

  const named = mediaType.examples;
  if (isObject(named)) {
    for (const [key, raw] of Object.entries(named)) {
      if (!isObject(raw)) continue;
      const value = raw.value;
      if (value === undefined) continue;
      const label = typeof raw.summary === 'string' ? raw.summary : humanizeKey(key);
      out.push({ kind, key, label, status, json: value });
    }
  }

  if (mediaType.example !== undefined) {
    const key = status ?? 'default';
    out.push({ kind, key, label: humanizeKey(key), status, json: mediaType.example });
  }

  return out;
}

/**
 * The spec's examples and the author's, by name: the author's example
 * replaces the spec's one with the same name, and can add new ones. A request
 * without any example gets one made from its schema.
 */
export function mergeExamples(
  document: OpenApiDocument,
  requestMedia: Schema | null,
  responses: { status: string; media: Schema | null }[],
  authored: AuthoredExample[],
): ExampleView[] {
  const merged = new Map<string, ExampleView>();
  /** Adds an example by its kind, status and key: 201 and 402 can each have an "AmazonPay" example. */
  const put = (view: ExampleView) =>
    merged.set(`${view.kind}:${view.status ?? ''}:${view.key}`, view);

  for (const view of specExamples(requestMedia, 'request')) put(view);
  for (const { status, media } of responses) {
    for (const view of specExamples(media, 'response', status)) put(view);
  }

  // The author's examples next, so they replace the spec's, and the step
  // below sees them. The status of `response.<status>[-suffix].json` is the
  // digits at the start of the key.
  for (const example of authored) {
    const status = example.kind === 'response' ? /^(\d+)/.exec(example.key)?.[1] : undefined;
    put({
      kind: example.kind,
      key: example.key,
      label: humanizeKey(example.key),
      status,
      json: example.json,
    });
  }

  // A made-up example comes last, only where there is none, so it never
  // stands next to one an author wrote.
  const existing = [...merged.values()];
  if (
    requestMedia &&
    isObject(requestMedia.schema) &&
    !existing.some((e) => e.kind === 'request')
  ) {
    put({
      kind: 'request',
      key: 'default',
      label: humanizeKey('example'),
      json: synthesizeExample(document, requestMedia.schema as Schema),
    });
  }
  for (const { status, media } of responses) {
    const hasOne = existing.some((e) => e.kind === 'response' && e.status === status);
    if (media && isObject(media.schema) && !hasOne) {
      put({
        kind: 'response',
        key: status,
        label: status,
        status,
        json: synthesizeExample(document, media.schema as Schema),
      });
    }
  }

  const order = (view: ExampleView) => (view.kind === 'request' ? 0 : 1);
  return [...merged.values()].sort(
    (a, b) =>
      order(a) - order(b) ||
      (a.status ?? '').localeCompare(b.status ?? '') ||
      a.key.localeCompare(b.key),
  );
}

export type { AuthoredExample };
