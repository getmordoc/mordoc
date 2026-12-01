/*
 * The placeholder shown while a page loads.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useUiStrings } from '../../i18n/useUiStrings.js';
import styles from './Skeleton.module.css';

function Block({ width = '100%', height = '1rem' }: { width?: string; height?: string }) {
  return <div className={styles.block} style={{ width, height }} aria-hidden="true" />;
}

/**
 * The placeholder App shows while the next page loads, laid out like an
 * article, so the page doesn't jump. Each bar gets its size inline; the CSS
 * moves the band, without script.
 */
export function Skeleton() {
  const t = useUiStrings();
  return (
    <div
      className={styles.page}
      role="status"
      aria-busy="true"
      aria-label={t.loading.pageAriaLabel}
    >
      <div className={styles.articleArea}>
        <div className={styles.article}>
          {/* Breadcrumb */}
          <div className={styles.breadcrumbRow}>
            <Block width="8rem" height="0.75rem" />
          </div>

          {/* Title, description and the line under it */}
          <div className={styles.header}>
            <Block width="62%" height="2.5rem" />
            <div className={styles.headerDesc}>
              <Block width="85%" height="1rem" />
              <Block width="58%" height="1rem" />
            </div>
            <Block width="5rem" height="0.7rem" />
          </div>

          {/* Paragraphs, with a heading between them */}
          <div className={styles.prose}>
            <div className={styles.paraGroup}>
              <Block width="100%" />
              <Block width="96%" />
              <Block width="88%" />
              <Block width="72%" />
            </div>

            <div className={styles.paraGroup}>
              <Block width="100%" />
              <Block width="93%" />
              <Block width="81%" />
            </div>

            <div className={styles.heading}>
              <Block width="42%" height="1.5rem" />
            </div>

            <div className={styles.paraGroup}>
              <Block width="100%" />
              <Block width="97%" />
              <Block width="89%" />
              <Block width="64%" />
            </div>

            <div className={styles.paraGroup}>
              <Block width="100%" />
              <Block width="76%" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
