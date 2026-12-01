/*
 * Draws a diagram's `Scene` as SVG, for any diagram type.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import type { Scene, Primitive } from '../../../types/scene.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';

interface SceneSvgProps {
  scene: Scene;
  // Draws at `scale` times the scene's size, over the `width: 100%` of
  // `.figure svg`; without it, the diagram in the page fits its box.
  scale?: number;
}

/**
 * Draws a `Scene` as SVG. It knows no diagram type, so a new type that makes
 * a `Scene` needs nothing here. `Scene` is imported as a type only, so no
 * code of the build comes into the browser.
 */
export function SceneSvg({ scene, scale }: SceneSvgProps) {
  const t = useUiStrings();
  const sizeStyle =
    scale !== undefined ? { width: scene.width * scale, height: scene.height * scale } : undefined;

  return (
    // aria-label names the diagram without role="img", which would hide the
    // labels inside from screen readers, and without the tooltip a <title> shows.
    <svg
      aria-label={t.diagram.ariaLabel}
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      width={scene.width}
      height={scene.height}
      style={sizeStyle}
      xmlns="http://www.w3.org/2000/svg"
    >
      {scene.primitives.map((primitive, index) => (
        <PrimitiveElement key={index} primitive={primitive} />
      ))}
    </svg>
  );
}

function PrimitiveElement({ primitive }: { primitive: Primitive }) {
  switch (primitive.type) {
    case 'rect':
      return (
        <rect
          x={primitive.x}
          y={primitive.y}
          width={primitive.width}
          height={primitive.height}
          style={{ fill: primitive.fill }}
          rx={primitive.rx}
          opacity={primitive.opacity}
        />
      );
    case 'line':
      return <LineElement primitive={primitive} />;
    case 'text':
      return <TextPrimitiveElement primitive={primitive} />;
    case 'image':
      return (
        <image
          href={primitive.href}
          x={primitive.x}
          y={primitive.y}
          width={primitive.width}
          height={primitive.height}
        />
      );
    case 'group':
      return (
        <g>
          {primitive.children.map((child, index) => (
            <PrimitiveElement key={index} primitive={child} />
          ))}
        </g>
      );
  }
}

type TextPrimitiveType = Extract<Primitive, { type: 'text' }>;

/**
 * Lines of text, with a `leadMarker` such as "3." in front of them. With
 * `anchor: 'middle'` each line is centered on `x`, so the marker can't stand
 * at a fixed distance from `x`: it goes left of the measured box of the
 * lines (`getBBox()`), because only the browser knows how wide text is.
 * `useLayoutEffect` measures before the browser paints, so the marker doesn't
 * jump.
 */
interface BackgroundBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function TextPrimitiveElement({ primitive }: { primitive: TextPrimitiveType }) {
  const lineHeight = primitive.lineHeight ?? primitive.fontSize * DEFAULT_LINE_HEIGHT_RATIO;
  const anchor = primitive.anchor ?? 'start';
  const linesRef = useRef<SVGTextElement>(null);
  const contentRef = useRef<SVGGElement>(null);
  const [markerX, setMarkerX] = useState(primitive.x - LEAD_MARKER_GAP);
  const [bgBox, setBgBox] = useState<BackgroundBox | null>(null);

  useLayoutEffect(() => {
    if (!primitive.leadMarker || anchor !== 'middle') return;
    const node = linesRef.current;
    if (!node) return;

    let cancelled = false;
    const measure = () => {
      if (!cancelled) setMarkerX(node.getBBox().x - LEAD_MARKER_GAP);
    };
    measure();

    // Inter loads after the page (`font-display: swap` in index.css), so the
    // first paint can use a narrower font, and the marker would end up too
    // close. Measured again when the fonts are ready; the lightbox opens
    // later, when they are.
    document.fonts?.ready.then(measure);

    return () => {
      cancelled = true;
    };
  }, [primitive.leadMarker, anchor, primitive.x, primitive.fontSize, primitive.lines.join('\n')]);

  // The background takes the measured box of the label and its marker. It
  // waits for `markerX`, so it measures the marker where it ends up.
  useLayoutEffect(() => {
    const background = primitive.background;
    if (!background) return;
    const node = contentRef.current;
    if (!node) return;

    let cancelled = false;
    const measure = () => {
      if (cancelled) return;
      const box = node.getBBox();
      setBgBox({
        x: box.x - background.paddingX,
        y: box.y - background.paddingY,
        width: box.width + background.paddingX * 2,
        height: box.height + background.paddingY * 2,
      });
    };
    measure();
    document.fonts?.ready.then(measure);

    return () => {
      cancelled = true;
    };
  }, [primitive.background, markerX, primitive.x, primitive.fontSize, primitive.lines.join('\n')]);

  return (
    <Fragment>
      {primitive.background && bgBox && (
        <rect
          x={bgBox.x}
          y={bgBox.y}
          width={bgBox.width}
          height={bgBox.height}
          rx={primitive.background.rx}
          style={{ fill: primitive.background.fill }}
        />
      )}
      <g ref={contentRef}>
        {/* React escapes each line, so a label can't add HTML. */}
        <text
          ref={linesRef}
          x={primitive.x}
          y={primitive.y}
          style={{ fill: primitive.fill }}
          fontSize={primitive.fontSize}
          fontWeight={primitive.fontWeight}
          textAnchor={anchor}
        >
          {primitive.lines.map((line, index) => (
            <tspan key={index} x={primitive.x} dy={index === 0 ? 0 : lineHeight}>
              {line}
            </tspan>
          ))}
        </text>
        {primitive.leadMarker && (
          <text
            x={markerX}
            y={primitive.y}
            style={{ fill: primitive.fill }}
            fontSize={primitive.fontSize}
            textAnchor="end"
          >
            {primitive.leadMarker}
          </text>
        )}
      </g>
    </Fragment>
  );
}

type LinePrimitiveType = Extract<Primitive, { type: 'line' }>;

function LineElement({ primitive }: { primitive: LinePrimitiveType }) {
  const { x1, y1, x2, y2, stroke, strokeWidth, dashed, arrow } = primitive;

  return (
    <Fragment>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        style={{ stroke }}
        strokeWidth={strokeWidth}
        strokeDasharray={dashed ? '4 4' : undefined}
      />
      {arrow && (
        <ArrowheadElement
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          color={stroke}
          length={primitive.arrowheadLength ?? DEFAULT_ARROWHEAD_LENGTH}
          width={primitive.arrowheadWidth ?? DEFAULT_ARROWHEAD_WIDTH}
        />
      )}
    </Fragment>
  );
}

/** The arrowhead of a `LinePrimitive` without its sizes; every theme sets them now. */
const DEFAULT_ARROWHEAD_LENGTH = 8;
const DEFAULT_ARROWHEAD_WIDTH = 5;

/** The line height of a `TextPrimitive` without one; every theme sets it now. */
const DEFAULT_LINE_HEIGHT_RATIO = 1.2;

/** The space between a `leadMarker` and its text, and the marker's place before it is measured. */
const LEAD_MARKER_GAP = 4;

/**
 * A filled triangle at (x2, y2), pointing away from (x1, y1). Not an SVG
 * `<marker>`, so each arrow can have its own color without a `<marker>` for
 * each color.
 */
function ArrowheadElement({
  x1,
  y1,
  x2,
  y2,
  color,
  length,
  width,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  length: number;
  width: number;
}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const hypot = Math.hypot(dx, dy) || 1; // guards against a zero-length line
  const unitX = dx / hypot;
  const unitY = dy / hypot;
  // At right angles to the line, where the two back corners are.
  const perpX = -unitY;
  const perpY = unitX;

  const backX = x2 - unitX * length;
  const backY = y2 - unitY * length;

  const points = [
    `${x2},${y2}`,
    `${backX + perpX * width},${backY + perpY * width}`,
    `${backX - perpX * width},${backY - perpY * width}`,
  ].join(' ');

  return <polygon points={points} style={{ fill: color }} />;
}
