/*
 * An article page: its breadcrumb, title, description and content.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useEffect } from 'react';
import { useLoaderData } from 'react-router';
import React from 'react';
import Markdoc from '@markdoc/markdoc';
import { useMordocData } from '../../data-context.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import { formatUiString } from '../../i18n/format.js';
import type { PageData } from '../../../types/content.js';
import { contentComponents } from '../../components/component-map.js';
import { Breadcrumb } from '../../layout/breadcrumb/Breadcrumb.js';
import { useBreadcrumbEntries } from '../../layout/breadcrumb/useBreadcrumb.js';
import styles from './ArticlePage.module.css';
import typography from '../../components/Typography.module.css';

/**
 * An article: its breadcrumb, title, description and content, in Content's
 * `.articleArea`. The route's loader already loaded the page, so
 * `useLoaderData()` has its `PageData`. `@markdoc/markdoc` is CommonJS, so it
 * is imported as a default: a named import such as `{ renderers }` fails,
 * although its types have one.
 */

function estimateReadTime(renderable: unknown): number {
  const text = JSON.stringify(renderable);
  const wordCount = text.split(/\s+/).length;
  return Math.max(1, Math.round(wordCount / 200));
}

export function ArticlePage() {
  const pageData = useLoaderData() as PageData;
  const { site } = useMordocData();
  const t = useUiStrings();

  const breadcrumb = useBreadcrumbEntries();
  const readTime = estimateReadTime(pageData.renderable);

  useEffect(() => {
    const pageTitle = pageData.frontmatter.title;
    document.title = pageTitle ? `${pageTitle} — ${site.name}` : site.name;
  }, [pageData.frontmatter.title, site.name]);

  const rendered = Markdoc.renderers.react(pageData.renderable, React, {
    components: contentComponents,
  });

  return (
    <article className={styles.article} data-pagefind-body>
      <div className={styles.articleMeta} data-pagefind-ignore>
        <Breadcrumb entries={breadcrumb} />
      </div>
      <header className={styles.articleHeader}>
        <h1 className={typography.title} data-pagefind-meta="title">
          {pageData.frontmatter.title}
        </h1>
        {typeof pageData.frontmatter.description === 'string' && (
          <p className={styles.description}>{pageData.frontmatter.description}</p>
        )}
        <div className={styles.metaRow} data-pagefind-ignore>
          <span className={styles.readTime}>
            {formatUiString(t.article.readTime, { count: readTime })}
          </span>
        </div>
      </header>
      <div className={typography.prose}>{rendered}</div>
    </article>
  );
}
