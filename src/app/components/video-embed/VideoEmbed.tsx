/*
 * The `videoEmbed` tag: a video on YouTube, Vimeo, Loom or another site.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { resolveVideoEmbed } from './providers.js';
import styles from './VideoEmbed.module.css';

interface VideoEmbedProps {
  src: string;
  thumbnail?: string;
  title?: string;
  alt?: string;
  aspectRatio?: string;
}

/**
 * A video on YouTube, Vimeo or Loom, in the provider's own player, which
 * shows the video's thumbnail, title and play button. Each player loads its
 * script with the page, about 200 KB for YouTube; `loading="lazy"` waits
 * until it is near the screen.
 *
 * `aspectRatio`, such as "4 / 3", replaces 16:9, mostly for Loom. For a site
 * Mordoc doesn't know (see providers.ts), it shows a card with the
 * `thumbnail` that links to the video in a new tab, in the thumbnail's
 * shape.
 */
export function VideoEmbed({ src, thumbnail, title, alt, aspectRatio }: VideoEmbedProps) {
  const [measuredRatio, setMeasuredRatio] = useState<string | undefined>(undefined);
  const embed = resolveVideoEmbed(src);
  const ratio = aspectRatio ?? measuredRatio;

  const label = alt ?? title ?? (embed ? `${embed.name} video` : 'External video');

  const handleThumbnailLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth && naturalHeight) setMeasuredRatio(`${naturalWidth} / ${naturalHeight}`);
  };

  return (
    <figure className={styles.figure}>
      <div className={styles.wrap} style={ratio ? { aspectRatio: ratio } : undefined}>
        {embed ? (
          <iframe
            className={styles.iframe}
            src={embed.embedUrl}
            title={label}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <a
            href={src}
            target="_blank"
            rel="noreferrer noopener"
            className={styles.card}
            aria-label={`Open: ${label}`}
          >
            {thumbnail ? (
              <img
                className={styles.thumbnail}
                src={thumbnail}
                alt=""
                onLoad={handleThumbnailLoad}
              />
            ) : (
              <div className={styles.fallback} />
            )}
            <span className={styles.toggle}>
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M7 5.5v13a1 1 0 0 0 1.53.848l10.5-6.5a1 1 0 0 0 0-1.696l-10.5-6.5A1 1 0 0 0 7 5.5Z"
                  fill="currentColor"
                />
              </svg>
            </span>
          </a>
        )}
      </div>
      {title && <figcaption className={styles.caption}>{title}</figcaption>}
    </figure>
  );
}

export default VideoEmbed;
