/*
 * A diagram in a page, drawn as SVG, which opens larger in a lightbox.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useRef,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { SceneSvg } from './SceneSvg.js';
import type { Scene } from '../../../types/scene.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import { useModalDialog } from '../../use-modal-dialog.js';
import styles from './Diagram.module.css';

interface DiagramProps {
  scene: Scene;
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;

/**
 * A diagram of any type, drawn from its `Scene` by `SceneSvg`, in a button
 * that opens a lightbox with the mouse and the keyboard. Like AdvancedImage,
 * the lightbox is a modal `<dialog>` (see use-modal-dialog.ts) in a portal on
 * `document.body`, rendered only when open, so the server never touches
 * `document`.
 */
export function Diagram({ scene }: DiagramProps) {
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <>
      <figure className={styles.figure}>
        <button
          type="button"
          className={styles.trigger}
          onClick={() => setIsOpen(true)}
          aria-haspopup="dialog"
        >
          <SceneSvg scene={scene} />
        </button>
      </figure>

      {isOpen && createPortal(<DiagramLightbox scene={scene} onClose={close} />, document.body)}
    </>
  );
}

/**
 * The diagram larger, in a modal dialog, with zoom buttons and +/- keys; body
 * scroll is locked while it is open. Each opening starts at 100%, freshly
 * fitted, because the lightbox mounts anew.
 */
function DiagramLightbox({ scene, onClose }: DiagramProps & { onClose: () => void }) {
  // `zoom` multiplies `fitScale`: 100% is the whole diagram in the lightbox,
  // so a small diagram grows and a large one shrinks.
  const [zoom, setZoom] = useState(1);
  const [fitScale, setFitScale] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const t = useUiStrings();
  const dialogRef = useModalDialog(onClose);

  const zoomIn = useCallback(
    () => setZoom((z) => Math.min(ZOOM_MAX, +(z + ZOOM_STEP).toFixed(2))),
    [],
  );
  const zoomOut = useCallback(
    () => setZoom((z) => Math.max(ZOOM_MIN, +(z - ZOOM_STEP).toFixed(2))),
    [],
  );

  // `fitScale` makes the diagram fill `wrapRef`, measured again when the
  // window changes size.
  useLayoutEffect(() => {
    const node = wrapRef.current;
    if (!node) return;

    const measure = () => {
      const { clientWidth, clientHeight } = node;
      if (clientWidth > 0 && clientHeight > 0) {
        setFitScale(Math.min(clientWidth / scene.width, clientHeight / scene.height));
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [scene.width, scene.height]);

  const effectiveScale = (fitScale ?? 1) * zoom;

  // + and - zoom; Escape belongs to the dialog.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') zoomIn();
      else if (e.key === '-') zoomOut();
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [zoomIn, zoomOut]);

  return (
    <dialog ref={dialogRef} className={styles.overlay} aria-label={t.diagram.previewAriaLabel}>
      <button
        className={styles.closeButton}
        onClick={onClose}
        aria-label={t.diagram.closePreviewLabel}
        type="button"
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M18 6L6 18M6 6L18 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div className={styles.zoomControls}>
        <button
          className={styles.zoomButton}
          onClick={zoomOut}
          disabled={zoom <= ZOOM_MIN}
          aria-label={t.diagram.zoomOutLabel}
          type="button"
        >
          −
        </button>
        <span className={styles.zoomLevel}>{Math.round(zoom * 100)}%</span>
        <button
          className={styles.zoomButton}
          onClick={zoomIn}
          disabled={zoom >= ZOOM_MAX}
          aria-label={t.diagram.zoomInLabel}
          type="button"
        >
          +
        </button>
      </div>

      <div
        className={styles.lightboxViewport}
        // The box takes the diagram's shape; see Diagram.module.css.
        style={{ '--diagram-ratio': scene.width / scene.height } as CSSProperties}
      >
        <div ref={wrapRef} className={styles.lightboxDiagramWrap}>
          {fitScale !== null && <SceneSvg scene={scene} scale={effectiveScale} />}
        </div>
      </div>
    </dialog>
  );
}

export default Diagram;
