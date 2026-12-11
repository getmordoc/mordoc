/*
 * The `clip` tag: a short, silent video that loops, in place of an animated
 * GIF.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useEffect, useRef, useState } from 'react';
import styles from './Clip.module.css';

/** How long the mouse rests on a playing clip before its pause button hides. */
const IDLE_DELAY_MS = 2000;

interface ClipProps {
  src: string;
  thumbnail?: string;
  title?: string;
  alt?: string;
}

/**
 * A short, silent video that loops. A GIF plays without a way to pause it,
 * which fails WCAG 2.2.2; a clip shows its `thumbnail` and plays or pauses
 * when clicked. It is not a video player: no lightbox, only the button,
 * which `alt` names. A long video with sound would be a tag of its own.
 */
export function Clip({ src, thumbnail, title, alt }: ClipProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  // True while the clip plays and the mouse has rested or left: the pause
  // button then hides, so it doesn't cover the clip, as on YouTube.
  const [isIdle, setIsIdle] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const stopIdleTimer = () => clearTimeout(idleTimer.current);

  const startIdleTimer = () => {
    stopIdleTimer();
    setIsIdle(false);
    idleTimer.current = setTimeout(() => setIsIdle(true), IDLE_DELAY_MS);
  };

  // A reader may follow a link before the timer runs out.
  useEffect(() => () => clearTimeout(idleTimer.current), []);

  const handlePlay = () => {
    setIsPlaying(true);
    startIdleTimer();
  };

  const handlePause = () => {
    setIsPlaying(false);
    stopIdleTimer();
    setIsIdle(false);
  };

  const handleMouseMove = () => {
    if (isPlaying) startIdleTimer();
  };

  const handleMouseLeave = () => {
    if (!isPlaying) return;
    stopIdleTimer();
    setIsIdle(true);
  };

  const toggle = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
    } else {
      el.pause();
    }
  };

  return (
    <figure className={styles.figure}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the mouse only shows or hides the button; the video and the button are the controls */}
      <div
        className={styles.wrap}
        data-idle={isIdle || undefined}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <video
          ref={videoRef}
          className={styles.video}
          src={src}
          poster={thumbnail}
          muted
          loop
          playsInline
          onClick={toggle}
          onPlay={handlePlay}
          onPause={handlePause}
        />
        {/* Cuts the button to a circle; see .toggleMask in Clip.module.css. */}
        <span className={styles.toggleMask}>
          <button
            type="button"
            className={styles.toggle}
            onClick={toggle}
            aria-label={
              isPlaying ? `Pause${alt ? `: ${alt}` : ''}` : `Play${alt ? `: ${alt}` : ''}`
            }
          >
            {isPlaying ? (
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
                <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
              </svg>
            ) : (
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
            )}
          </button>
        </span>
      </div>
      {title && <figcaption className={styles.caption}>{title}</figcaption>}
    </figure>
  );
}

export default Clip;
