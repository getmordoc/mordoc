/*
 * The types of a diagram's scene: the shapes the browser draws as SVG.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/** A filled rectangle, such as an activation bar. */
export interface RectPrimitive {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  /** The corner radius in px. Without it, the corners are square. */
  rx?: number;
  opacity?: number;
}

/**
 * A straight line, such as a lifeline or a message arrow. With `arrow`, it
 * ends at (x2, y2) in a filled triangle.
 */
export interface LinePrimitive {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
  dashed?: boolean;
  arrow?: boolean;
  /** With `arrow`: the length of the arrowhead, from its tip to its back corners. */
  arrowheadLength?: number;
  /** With `arrow`: how far each back corner of the arrowhead stands out from the line. */
  arrowheadWidth?: number;
}

/**
 * Lines of text, from (x, y) down, with (x, y) on the baseline of the first
 * line. The text breaks only where `lines` breaks: it never wraps by itself.
 */
export interface TextPrimitive {
  type: 'text';
  x: number;
  y: number;
  lines: string[];
  fill: string;
  fontSize: number;
  fontWeight?: 'normal' | 'bold';
  /** The SVG `text-anchor`, `start` by default. */
  anchor?: 'start' | 'middle' | 'end';
  /** The distance from one baseline to the next, for more than one line. */
  lineHeight?: number;
  /**
   * A short marker, such as the step number "3.", left of the first line. It
   * is kept out of `lines`, so it doesn't shift the centering of the text: it
   * hangs in front of it like a list bullet.
   */
  leadMarker?: string;
  /**
   * A filled rectangle behind the text and its `leadMarker`, so it stays
   * readable on the dotted grid of the diagram. The browser sizes it, because
   * only the browser knows how wide the text is.
   */
  background?: {
    fill: string;
    /** The space around the text, in px. */
    paddingX: number;
    paddingY: number;
    /** The corner radius in px. Without it, the corners are square. */
    rx?: number;
  };
}

/** An image by its URL, such as an icon in the site's `public/` folder. */
export interface ImagePrimitive {
  type: 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  href: string;
}

/** Shapes that belong together, such as an actor's icon and its name. */
export interface GroupPrimitive {
  type: 'group';
  id?: string;
  children: Primitive[];
}

export type Primitive =
  | RectPrimitive
  | LinePrimitive
  | TextPrimitive
  | ImagePrimitive
  | GroupPrimitive;

/**
 * A diagram as plain data: what to draw, without SVG or React. The build
 * makes it when it transforms a page, and the browser draws it in
 * `SceneSvg.tsx`. The browser imports only this type, so the code that makes
 * a scene stays out of its bundle.
 */
export interface Scene {
  width: number;
  height: number;
  primitives: Primitive[];
}
