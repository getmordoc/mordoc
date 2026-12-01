/*
 * The page shown when a page fails to load.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useLocation } from 'react-router';
import { Button } from '../../components/button/Button.js';
import { Footer } from '../../layout/footer/Footer.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import styles from './RouteError.module.css';

/**
 * Shown when a page's loader or render throws, mostly when its chunk doesn't
 * load: the dev server stopped, the network dropped, or a new deploy changed
 * the chunks. One message for every error: the error itself means nothing to
 * a reader, can show internal paths, and React Router logs it. It shows in
 * App's <Outlet />, so the header and side navigation still work. The button
 * reloads the whole page, because the browser keeps a failed import.
 */
export function RouteError() {
  const location = useLocation();
  const t = useUiStrings();
  return (
    <div className={styles.page}>
      <div className={styles.articleArea}>
        <div className={styles.article} role="alert">
          <h1 className={styles.title}>{t.routeError.title}</h1>
          <p className={styles.description}>{t.routeError.description}</p>
          <Button path={location.pathname + location.search + location.hash} reloadDocument>
            {t.routeError.reloadButton}
          </Button>
        </div>
      </div>
      <Footer />
    </div>
  );
}
