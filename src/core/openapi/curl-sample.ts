/*
 * Makes the cURL code sample of an API page, in the build.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { FieldView, OpenApiDocument } from '../../types/api.js';
import { isObject } from './schema-walk.js';

// Mordoc makes the cURL sample itself, without a library for code samples:
// cURL is the one sample every API page needs. `samples` is a list, so other
// languages can be added later.

/**
 * The value in single quotes for the shell. Each `'` in it becomes `'\''`,
 * or a sample with an apostrophe in an example would fail when pasted.
 */
function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** The first server of the spec, or `https://api.example.com` without one. */
function serverUrl(document: OpenApiDocument): string {
  const servers = document.servers;
  if (Array.isArray(servers) && servers.length > 0 && isObject(servers[0])) {
    const url = (servers[0] as Record<string, unknown>).url;
    if (typeof url === 'string' && url !== '') return url.replace(/\/+$/, '');
  }
  return 'https://api.example.com';
}

/**
 * A value for a path, query or header parameter. `concrete` is false for a
 * `<placeholder>` the reader replaces: it isn't URL-encoded, because
 * `/payments/%3Cid%3E` tells the reader nothing where `/payments/<id>` does.
 */
function parameterValue(field: FieldView): { value: string; concrete: boolean } {
  if (field.enum && field.enum.length > 0) {
    return { value: field.enum[0] as string, concrete: true };
  }
  if (typeof field.default === 'string' || typeof field.default === 'number') {
    return { value: String(field.default), concrete: true };
  }
  if (field.type === 'integer' || field.type === 'number') return { value: '0', concrete: true };
  if (field.type === 'boolean') return { value: 'true', concrete: true };
  return { value: `<${field.name}>`, concrete: false };
}

/** The URL-encoded value, with a `<placeholder>` as it is. */
function encodeValue(picked: { value: string; concrete: boolean }): string {
  return picked.concrete ? encodeURIComponent(picked.value) : picked.value;
}

export interface CurlSampleInput {
  document: OpenApiDocument;
  method: string;
  /** The path in the spec, such as "/payments/{id}". */
  path: string;
  pathParams: FieldView[];
  queryParams: FieldView[];
  headerParams: FieldView[];
  mediaType: string | null;
  /** The body of the request: the example's, or one Mordoc made. */
  body: unknown;
}

/**
 * A cURL command for one operation that works when pasted: the path with
 * its parameters filled in, the required query parameters and headers, and
 * the body the example shows.
 */
export function buildCurlSample(input: CurlSampleInput): string {
  const { document, method, path, pathParams, queryParams, headerParams, mediaType, body } = input;

  let url = path;
  for (const param of pathParams) {
    url = url.replace(`{${param.name}}`, encodeValue(parameterValue(param)));
  }

  // Only the required parameters and headers: the page lists the others, and
  // they would hide the required ones in placeholders.
  const query = queryParams
    .filter((p) => p.required)
    .map((p) => `${encodeURIComponent(p.name)}=${encodeValue(parameterValue(p))}`);
  if (query.length > 0) url += `?${query.join('&')}`;

  const lines = [`curl -X ${method.toUpperCase()} ${shellQuote(`${serverUrl(document)}${url}`)}`];

  if (mediaType) lines.push(`-H ${shellQuote(`Content-Type: ${mediaType}`)}`);
  for (const header of headerParams.filter((p) => p.required)) {
    lines.push(`-H ${shellQuote(`${header.name}: ${parameterValue(header).value}`)}`);
  }

  if (body !== undefined && body !== null && mediaType) {
    const payload = mediaType.includes('json') ? JSON.stringify(body, null, 2) : String(body);
    lines.push(`-d ${shellQuote(payload)}`);
  }

  return lines.join(' \\\n  ');
}
