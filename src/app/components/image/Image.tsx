/*
 * An image in a page, from `![alt](src)` or the `image` tag.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import styles from './Image.module.css';

interface ImageProps {
  src: string;
  alt?: string;
  title?: string;
}

/**
 * A plain `<img>`, which HTML allows wherever an image is written. Markdoc
 * puts every Markdown image in a paragraph, where a block such as `<figure>`
 * isn't allowed. The title shows on hover.
 */
export function Image({ src, alt = '', title }: ImageProps) {
  return <img src={src} alt={alt} title={title} className={styles.image} />;
}

export default Image;
