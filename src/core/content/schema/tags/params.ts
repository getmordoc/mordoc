/*
 * The Markdoc schema of the `params` tag: the fields of an API page in an
 * enrichment file.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * The fields in an enrichment file of an API page.
 *
 * ```markdown
 * {% params %}                              ← parameters + request body
 * {% params in="response" status="402" %}   ← one response
 * {% params mode="replace" %}               ← the rare full override
 * ```
 *
 * An operation file has both text and fields. Without the tag, a `###` in the
 * text would become a field by mistake. `mode` is set on the tag, not on each
 * field.
 *
 * The schema is here so Markdoc reports a typo in `in` or `mode`. It has no
 * `transform` or `render`: `enrichment-parser.ts` reads the tag before the
 * transform and splits it on its `###` headings, so they never become
 * headings on the page. Outside an enrichment file, Markdoc shows its content
 * as it is.
 */
export const params: Schema = {
  inline: false,
  children: ['heading', 'paragraph', 'list', 'fence', 'blockquote', 'tag', 'hr'],
  attributes: {
    in: { type: String, default: 'request', matches: ['request', 'response'] },
    status: { type: String },
    mode: { type: String, default: 'append', matches: ['append', 'replace'] },
  },
};
