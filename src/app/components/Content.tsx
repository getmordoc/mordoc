/*
 * The content area of every page: an article with its table of contents and
 * footer, or a landing page over the full width.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useLoaderData, useMatches } from 'react-router';
import { ArticlePage } from '../pages/article/ArticlePage.js';
import { LandingPage } from '../pages/landing/LandingPage.js';
import { Toc } from '../layout/toc/Toc.js';
import { Footer } from '../layout/footer/Footer.js';
import type { PageData } from '../../types/content.js';
import type { LayoutKind } from '../routes.js';
import styles from './Content.module.css';

/**
 * Places a page in App's `.contentArea`; ArticlePage and LandingPage only
 * render their own content.
 *
 * - An article: the article and its table of contents side by side, with the
 *   footer under the article only. The footer is placed here, because it
 *   must leave out the table of contents' column.
 * - A landing page: the full width, without a table of contents, with the
 *   footer under it.
 *
 * It reads the layout from the route's `handle`, as App does, not from the
 * frontmatter, so there is one place that says it.
 */
export function Content() {
  const pageData = useLoaderData() as PageData;
  const matches = useMatches();
  const layoutKind = (matches.at(-1)?.handle as { layout?: LayoutKind } | undefined)?.layout;

  if (layoutKind === 'landing') {
    return (
      <div className={styles.landingLayout}>
        <LandingPage />
        <Footer />
      </div>
    );
  }

  return (
    <div className={styles.contentAreaGrid}>
      <div className={styles.articleArea}>
        <ArticlePage />
      </div>
      <aside className={styles.tocArea}>
        <Toc items={pageData.toc} />
      </aside>
      <div className={styles.footerArea}>
        <Footer />
      </div>
    </div>
  );
}
