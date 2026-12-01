/*
 * The page for a path without a page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useLocation } from 'react-router';
import { Button } from '../../components/button/Button.js';
import { Footer } from '../../layout/footer/Footer.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import styles from './NotFound.module.css';

/**
 * The page for a path without a page, as wide as an article, without a table
 * of contents. It only shows the message: Mordoc sets no HTTP status for it.
 */
export function NotFound() {
  const location = useLocation();
  const t = useUiStrings();
  // `{path}` becomes a <code> element, so the text is split around it;
  // formatUiString only gives text.
  const [beforePath, afterPath] = t.notFound.description.split('{path}');
  return (
    <div className={styles.page}>
      <div className={styles.articleArea}>
        <div className={styles.article}>
          <p className={styles.code404} aria-hidden="true">
            404
          </p>
          <h1 className={styles.title}>{t.notFound.title}</h1>
          <p className={styles.description}>
            {beforePath}
            <code className={styles.path}>{location.pathname}</code>
            {afterPath}
          </p>
          <Button path="/">{t.notFound.goHomeButton}</Button>
        </div>
      </div>
      <Footer />
    </div>
  );
}
