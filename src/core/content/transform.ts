/*
 * Transforms the parsed pages with Markdoc, and makes each page's table of
 * contents from its rendered headings.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import Markdoc from '@markdoc/markdoc';
import type { Config, RenderableTreeNode } from '@markdoc/markdoc';
import { createSlugger } from './slug.js';
import { createArticleMarkdocConfig, createLandingMarkdocConfig } from './schema/index.js';
import type { LinkTargets, ParsedPage, TransformedPage, TocEntry } from '../../types/content.js';
import type { ContentValidator } from './content-validator.js';

/** The text of a heading, for the table of contents. */
function extractText(children: RenderableTreeNode[]): string {
  let text = '';
  for (const child of children) {
    if (typeof child === 'string') text += child;
    else if (Markdoc.Tag.isTag(child)) text += extractText(child.children);
  }
  return text;
}

function walk(node: RenderableTreeNode, visit: (n: RenderableTreeNode) => void): void {
  visit(node);
  if (Markdoc.Tag.isTag(node)) {
    for (const child of node.children) walk(child, visit);
  }
}

/**
 * The table of contents: the headings of level 2 to 6 in the transformed
 * page, with the ids the page shows.
 */
function extractToc(root: RenderableTreeNode): TocEntry[] {
  const entries: TocEntry[] = [];
  walk(root, (node) => {
    if (!Markdoc.Tag.isTag(node)) return;

    let level: number | null = null;
    if (node.name === 'Heading') {
      const l = node.attributes.level;
      if (typeof l === 'number' && l >= 2 && l <= 6) level = l;
    }
    if (level === null) return;

    const id = typeof node.attributes.id === 'string' ? node.attributes.id : '';
    if (id === '') return;
    const title = extractText(node.children).trim();
    if (title === '') return;
    entries.push({ id, title, level });
  });
  return entries;
}

/**
 * Transforms the parsed pages. Each page gets its own slugger for the ids of
 * its headings, and the variables of config/variables.yaml.
 *
 * The `validator` first validates each page with the same config, so the
 * caller decides whether to report or stop. A fallback isn't validated: its
 * page is validated in the default language.
 *
 * @param linkTargets - What a content link can lead to; the link schemas
 *   read it from the variables to check and lowercase the link.
 */
export function transformContent(
  pages: ParsedPage[],
  variables: Record<string, unknown>,
  linkTargets: LinkTargets,
  validator: ContentValidator,
): TransformedPage[] {
  // A page is a landing page when its frontmatter says `layout: landing`;
  // every other page is an article page.
  const bases = {
    landing: createLandingMarkdocConfig(),
    article: createArticleMarkdocConfig(),
  };
  const out: TransformedPage[] = [];

  for (const page of pages) {
    const base = page.frontmatter.layout === 'landing' ? bases.landing : bases.article;
    const slugger = createSlugger();
    // `linkTargets` and `slugger` are spread last so a user variable with
    // their name can't shadow them.
    const config: Config = {
      ...base,
      variables: { ...(base.variables ?? {}), ...variables, linkTargets, slugger },
    };

    if (!page.entry.isFallback) validator.validate(page.ast, config);

    const raw = Markdoc.transform(page.ast, config);

    // `Markdoc.transform` may give an array by its type, but gives one root
    // node for a parsed document. Stop if that ever changes.
    if (Array.isArray(raw)) {
      throw new Error(`Unexpected array result from Markdoc.transform for ${page.entry.filePath}`);
    }

    const renderable = raw;
    const toc = extractToc(renderable);

    out.push({
      entry: page.entry,
      frontmatter: page.frontmatter,
      toc,
      renderable,
    });
  }

  return out;
}
