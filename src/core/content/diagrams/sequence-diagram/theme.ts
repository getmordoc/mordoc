/*
 * The colors and sizes of a sequence diagram.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

// The colors are CSS variables, not fixed colors: the build writes them into
// the scene, and the browser fills them in, so they follow light and dark
// mode. Diagram.module.css has the colors.

/**
 * The colors of the activation bars, by actor in order, so a diagram always
 * has the same colors. Bars next to each other stay apart for readers with
 * color blindness too.
 */
const ACTIVATION_COLORS = [
  'var(--diagram-activation-1)', // blue
  'var(--diagram-activation-2)', // green
  'var(--diagram-activation-3)', // magenta
  'var(--diagram-activation-4)', // yellow
  'var(--diagram-activation-5)', // aqua
  'var(--diagram-activation-6)', // orange
  'var(--diagram-activation-7)', // violet
  'var(--diagram-activation-8)', // red
];

export const theme = {
  activationColors: ACTIVATION_COLORS,

  // Layout
  marginX: 90, // horizontal margin before the first / after the last lifeline
  columnWidth: 260, // horizontal space allotted per actor lifeline
  headerHeight: 70, // vertical space reserved for each actor's icon + label
  iconSize: 40,
  topPadding: 40, // gap between the header row and the first message
  stepHeight: 60, // vertical space allotted per message
  bottomPadding: 30, // gap between the last message and the lifeline's end

  // Activation bars
  activationWidth: 10,
  activationPadding: 14, // how far a bar extends above/below the arrows it spans

  // Self-message loop
  selfLoopWidth: 40,
  selfLoopHalfHeight: 20,

  // Arrowheads
  arrowheadLength: 8,
  arrowheadWidth: 5,

  // Ink
  lifelineStroke: 'var(--diagram-lifeline)', // muted, uniform across every actor
  arrowStroke: 'var(--diagram-arrow)',
  labelColor: 'var(--diagram-label)',
  labelFontSize: 13,
  // The distance between the lines of a label, which also sets how much
  // higher a row gets for each extra line.
  labelLineHeight: 15,
  // The space between a message's label and the arrow under it.
  labelArrowGap: 10,
  actorLabelFontSize: 14,

  // Message label background
  // The color of the canvas, so it hides the dotted grid behind a label
  // without showing a box.
  labelBg: 'var(--diagram-label-bg)',
  labelBgPaddingX: 4,
  labelBgPaddingY: 3,
  labelBgRadius: 4,
};
