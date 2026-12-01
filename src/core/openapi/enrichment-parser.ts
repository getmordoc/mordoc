/*
 * Parses the enrichment files of the API pages into their text and their
 * fields.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { readFile } from 'node:fs/promises';
import Markdoc from '@markdoc/markdoc';
import type { Config, Node, RenderableTreeNode } from '@markdoc/markdoc';
import { createArticleMarkdocConfig } from '../content/schema/index.js';
import type { ContentValidator } from '../content/content-validator.js';
import { createSlugger } from '../content/slug.js';
import { CONDITIONAL_BADGE } from './badges.js';
import type { LinkTargets } from '../../types/content.js';
import type {
  Badge,
  EnrichmentEntry,
  EnrichmentField,
  ParamsScope,
  ParsedEnrichment,
} from '../../types/api.js';
import type { Diagnostics } from './diagnostics.js';

// A `{% params %}` block is split before the transform, so its `###`
// headings name fields and never become headings on the page. The text of
// each field is then transformed on its own, with the article config plus
// `badge`, so it works like a page.
//
// A wrong block is a warning: it is skipped, and the page still shows the
// spec. The `ContentValidator` also validates each file, with the pages.

/** Markdoc's `Node.type` of a heading; a field is a level-3 heading. */
const FIELD_HEADING_LEVEL = 3;

/**
 * The text of a parsed heading, which names a field. Inline code counts too,
 * so `### \`card_token\`` names the same field as `### card_token`.
 */
function astText(node: Node): string {
  let text = '';
  if (node.type === 'text' || node.type === 'code') {
    const content = node.attributes.content;
    if (typeof content === 'string') text += content;
  }
  for (const child of node.children) {
    text += astText(child);
  }
  return text;
}

/**
 * Transforms nodes as one `document`, so the result has one root node, as a
 * page has. Null when there is no text. Each call has its own slugger, so a
 * heading in a field's text gets an id unique in that text.
 */
function transformNodes(nodes: Node[], config: Config): RenderableTreeNode | null {
  if (nodes.length === 0) return null;
  const doc = new Markdoc.Ast.Node('document', {}, nodes);
  const scoped: Config = {
    ...config,
    variables: { ...(config.variables ?? {}), slugger: createSlugger() },
  };
  const rendered = Markdoc.transform(doc, scoped);
  if (Array.isArray(rendered)) {
    // A document gives one root node; stop here if Markdoc ever changes that.
    return rendered.length > 0 ? (rendered[0] as RenderableTreeNode) : null;
  }
  if (Markdoc.Tag.isTag(rendered) && rendered.children.length === 0) return null;
  return rendered;
}

/**
 * The `badge` of a heading: `conditional`, in any case, becomes lowercase;
 * other text stays as written. Validation reports a badge that isn't text.
 */
function readBadge(node: Node): Badge | null {
  const raw = node.attributes.badge;
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (text === '') return null;
  return text.toLowerCase() === CONDITIONAL_BADGE ? CONDITIONAL_BADGE : text;
}

/**
 * Splits a `{% params %}` block, or a schema file, into one field for each
 * `###` heading. Text before the first heading is reported and left out: the
 * writer expected it to show somewhere.
 */
function splitEntries(
  children: Node[],
  scope: ParamsScope,
  mode: 'append' | 'replace',
  filePath: string,
  config: Config,
  diagnostics: Diagnostics,
): EnrichmentField[] {
  const fields: EnrichmentField[] = [];
  let current: { path: string; badge: Badge | null; body: Node[] } | null = null;
  let strayLeadingContent = false;

  const flush = () => {
    if (!current) return;
    fields.push({
      path: current.path,
      scope,
      mode,
      badge: current.badge,
      body: transformNodes(current.body, config),
    });
    current = null;
  };

  for (const child of children) {
    const isFieldHeading =
      child.type === 'heading' && child.attributes.level === FIELD_HEADING_LEVEL;

    if (isFieldHeading) {
      flush();
      const path = astText(child).trim();
      if (path === '') {
        diagnostics.warn(`${filePath}: a "###" entry has an empty name — skipped.`);
        continue;
      }
      current = { path, badge: readBadge(child), body: [] };
      continue;
    }

    if (current) {
      current.body.push(child);
    } else if (child.type !== 'text' || astText(child).trim() !== '') {
      strayLeadingContent = true;
    }
  }
  flush();

  if (strayLeadingContent) {
    diagnostics.warn(
      `${filePath}: content before the first "###" entry inside a {% params %} block is ignored. ` +
        `Move it outside the block to render it as narrative.`,
    );
  }

  return fields;
}

/** Reads and validates the scope attributes on one `{% params %}` tag. */
function readScope(node: Node, filePath: string, diagnostics: Diagnostics): ParamsScope | null {
  const where = node.attributes.in;
  const status = node.attributes.status;

  if (where === undefined || where === 'request') {
    if (status !== undefined) {
      diagnostics.warn(
        `${filePath}: {% params %} has "status" without in="response" — status ignored.`,
      );
    }
    return { in: 'request' };
  }

  if (where !== 'response') {
    diagnostics.warn(
      `${filePath}: {% params in="${String(where)}" %} is not a valid scope — block skipped. ` +
        `Use a bare {% params %} for parameters and request body, or in="response" with a status.`,
    );
    return null;
  }

  if (status === undefined || String(status) === '') {
    // A response block needs its `status`: requests and responses often have
    // fields with the same name, so text would land on the wrong one.
    diagnostics.warn(
      `${filePath}: {% params in="response" %} requires a "status" attribute — block skipped.`,
    );
    return null;
  }

  return { in: 'response', status: String(status) };
}

/** The `mode` of a block; `append` by default. */
function readMode(node: Node, filePath: string, diagnostics: Diagnostics): 'append' | 'replace' {
  const mode = node.attributes.mode;
  if (mode === undefined) return 'append';
  if (mode === 'append' || mode === 'replace') return mode;
  diagnostics.warn(
    `${filePath}: {% params mode="${String(mode)}" %} is not valid — using "append". ` +
      `Valid modes: append, replace.`,
  );
  return 'append';
}

/**
 * Parses one enrichment file. An operation file needs `{% params %}` around
 * its fields, because it also has text, where a `###` would otherwise become
 * a field by mistake. In a schema file, every heading is a field, so it
 * needs no `{% params %}`, and has no text of its own.
 */
async function parseFile(
  entry: EnrichmentEntry,
  config: Config,
  diagnostics: Diagnostics,
  validator: ContentValidator,
): Promise<ParsedEnrichment | null> {
  let raw: string;
  try {
    raw = await readFile(entry.filePath, 'utf-8');
  } catch (err) {
    diagnostics.warn(
      `Failed to read enrichment file ${entry.filePath}: ${(err as Error).message} — skipped.`,
    );
    return null;
  }

  // Parsed with its file path, so validation results name the file.
  const ast = Markdoc.parse(raw, entry.filePath);
  validator.validate(ast, config);
  const fields: EnrichmentField[] = [];
  const narrativeNodes: Node[] = [];

  for (const child of ast.children) {
    if (child.type === 'tag' && child.tag === 'params') {
      const scope = readScope(child, entry.filePath, diagnostics);
      if (!scope) continue;
      const mode = readMode(child, entry.filePath, diagnostics);
      fields.push(
        ...splitEntries(child.children, scope, mode, entry.filePath, config, diagnostics),
      );
      continue;
    }

    if (entry.kind === 'schema') {
      // A schema file needs no `{% params %}`: its content is split below, so
      // `### country` works with or without one.
      narrativeNodes.push(child);
      continue;
    }

    narrativeNodes.push(child);
  }

  let narrative: RenderableTreeNode | null = null;

  if (entry.kind === 'schema') {
    fields.push(
      ...splitEntries(
        narrativeNodes,
        { in: 'request' },
        // A schema file replaces the spec's description: both describe the
        // same field, and the better text wins.
        'replace',
        entry.filePath,
        config,
        diagnostics,
      ),
    );
  } else {
    narrative = transformNodes(narrativeNodes, config);
  }

  return {
    specId: entry.specId,
    kind: entry.kind,
    target: entry.target,
    filePath: entry.filePath,
    narrative,
    fields,
  };
}

/**
 * The key of a parsed enrichment file, such as
 * `"payments/operation/createPayment"`. The API id is part of it, so two APIs
 * can each have a `schemas/Address.md`.
 */
export function enrichmentKey(
  specId: string,
  kind: 'operation' | 'schema',
  target: string,
): string {
  return `${specId}/${kind}/${target}`;
}

/**
 * The Markdoc config for enrichment files: the article config, with the
 * `badge` annotation declared on headings, as in
 * `### willing {% badge="conditional" %}`. It is read by `readBadge()`, not
 * rendered.
 */
function createApiEnrichmentMarkdocConfig(): Config {
  const base = createArticleMarkdocConfig();
  const heading = base.nodes?.heading ?? {};
  return {
    ...base,
    nodes: {
      ...base.nodes,
      heading: {
        ...heading,
        attributes: { ...heading.attributes, badge: { type: String, render: false } },
      },
    },
  };
}

/**
 * Parses every enrichment file, by its key. The variables and link targets
 * are the same as for the pages, so variables and links work the same.
 */
export async function parseApiDocs(
  entries: EnrichmentEntry[],
  variables: Record<string, unknown>,
  linkTargets: LinkTargets,
  diagnostics: Diagnostics,
  validator: ContentValidator,
): Promise<Map<string, ParsedEnrichment>> {
  const base = createApiEnrichmentMarkdocConfig();
  // `linkTargets` is spread last so a user variable with that name can't
  // replace it, as in `transformContent`.
  const config: Config = {
    ...base,
    variables: { ...(base.variables ?? {}), ...variables, linkTargets },
  };

  const out = new Map<string, ParsedEnrichment>();
  for (const entry of entries) {
    const parsed = await parseFile(entry, config, diagnostics, validator);
    if (!parsed) continue;
    out.set(enrichmentKey(entry.specId, entry.kind, entry.target), parsed);
  }
  return out;
}
