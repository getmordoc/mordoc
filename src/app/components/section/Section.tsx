/*
 * The `section` tag: a block of a landing page, over the full width.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type React from 'react';
import styles from './Section.module.css';

interface SectionProps {
  title?: string;
  background?: string;
  children?: React.ReactNode;
}

/**
 * A block of a landing page, with an optional background image and an
 * optional title as an `<h2>`, and its content centered at a readable width.
 * The background color is `--section-bg` in Section.module.css, not an
 * attribute, so the site sets it once.
 */
export function Section({ title, background, children }: SectionProps) {
  const style: React.CSSProperties = {};
  if (background) {
    style.backgroundImage = `url(${background})`;
  }

  const className = [styles.section, background ? styles.hasBackgroundImage : '']
    .filter(Boolean)
    .join(' ');

  return (
    <section className={className} style={style}>
      <div className={styles.inner}>
        {title && <h2 className={styles.sectionTitle}>{title}</h2>}
        <div className={styles.content}>{children}</div>
      </div>
    </section>
  );
}

export default Section;
