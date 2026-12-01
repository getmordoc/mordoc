/*
 * The method and path at the top of an API page, such as `POST /payments`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import styles from './Endpoint.module.css';

/**
 * The method pill and path template at the top of an operation page:
 * `POST /payments`.
 *
 * The pill needs its own semantic colors rather than the site accent: GET,
 * POST, PUT and DELETE are a fixed, universally-recognized vocabulary, and a
 * reader scanning a reference identifies an operation by that color before
 * reading a word of it. Tinting them all with one brand accent would throw
 * away the fastest signal on the page.
 */
/**
 * The method and path of an operation, such as `POST /payments`. The method
 * has its own color, not the accent: readers know GET, POST, PUT and DELETE
 * by their colors from other API references.
 */
export function Endpoint({ method, path }: { method: string; path: string }) {
  const modifier = styles[method.toLowerCase()] ?? '';
  return (
    <div className={styles.endpoint}>
      <span className={`${styles.method} ${modifier}`}>{method}</span>
      <code className={styles.path}>{path}</code>
    </div>
  );
}
