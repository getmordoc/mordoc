/*
 * The `hero` tag: the large banner at the top of a landing page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type React from 'react';
import styles from './Hero.module.css';

interface HeroProps {
  title: string;
  titleAccent?: string;
  description?: string;
  image?: string;
  background?: string;
  children?: React.ReactNode;
}

/**
 * A centered banner with a title, and an `image` under the buttons when it
 * has one. `titleAccent` is a second line of the title in the accent color.
 * `background` is an image without an overlay, so the author picks one that
 * fits the text colors. The colors are variables in Hero.module.css
 * (--hero-bg, --hero-title-color, --hero-title-accent-color,
 * --hero-desc-color), so the site sets them once.
 */
export function Hero({ title, titleAccent, description, image, background, children }: HeroProps) {
  const style: React.CSSProperties = {};
  if (background) {
    style.backgroundImage = `url(${background})`;
  }

  return (
    <section className={styles.hero} style={style}>
      <div className={styles.inner}>
        <div className={styles.heroText}>
          <h1 className={styles.heroTitle}>
            <span>{title}</span>
            {titleAccent && (
              <>
                <br />
                <span className={styles.titleAccent}>{titleAccent}</span>
              </>
            )}
          </h1>
          {description && <p className={styles.heroDescription}>{description}</p>}
          {children && <div className={styles.heroCtas}>{children}</div>}
        </div>
        {image && (
          <div className={styles.heroImageWrap}>
            <img src={image} alt="" className={styles.heroImage} />
          </div>
        )}
      </div>
    </section>
  );
}

export default Hero;
