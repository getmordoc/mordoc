/*
 * Lays out a sequence diagram as a `Scene`: the actors, their lifelines and
 * activation bars, and the numbered messages.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Scene, Primitive } from '../../../../types/scene.js';
import type { SequenceDiagramAst } from './parser.js';
import { theme } from './theme.js';

/** The rows of messages in which an actor's activation bar runs without a break. */
interface ActivationInterval {
  actorId: string;
  startRow: number;
  endRow: number;
}

/** Lays out a parsed sequence diagram as a `Scene`, in the build. */
export function computeLayout(ast: SequenceDiagramAst): Scene {
  const { actors, messages } = ast;

  const actorIndex = new Map(actors.map((actor, i) => [actor.id, i]));
  const columnX = (i: number) => theme.marginX + i * theme.columnWidth;

  const width = theme.marginX * 2 + Math.max(0, actors.length - 1) * theme.columnWidth;
  // The header grows with the actor name with the most lines, so a second
  // line never covers the first message. `headerHeight` is the least.
  const maxActorLines = Math.max(1, ...actors.map((actor) => actor.lines.length));
  const lifelineTop = theme.headerHeight + (maxActorLines - 1) * theme.labelLineHeight;

  // A row grows with the lines of its label. The extra height (`rowExtra`)
  // goes above the arrow, where the label is, so the space under each arrow
  // stays `stepHeight / 2`.
  const rowExtra = messages.map((m) => Math.max(0, m.lines.length - 1) * theme.labelLineHeight);
  const rowHeights = rowExtra.map((extra) => theme.stepHeight + extra);
  const rowTops: number[] = [];
  {
    let acc = 0;
    for (const rowHeight of rowHeights) {
      rowTops.push(acc);
      acc += rowHeight;
    }
  }
  const totalMessagesHeight = rowHeights.reduce((sum, rowHeight) => sum + rowHeight, 0);

  const height = lifelineTop + theme.topPadding + totalMessagesHeight + theme.bottomPadding;
  const lifelineBottom = height;

  /**
   * The height of a row's arrow, lowered by the row's `rowExtra`, so the lines
   * of its label fit above it.
   */
  const messageY = (row: number) =>
    lifelineTop + theme.topPadding + rowTops[row] + theme.stepHeight / 2 + rowExtra[row];

  const activationIntervals = computeActivationIntervals(messages, actorIndex);
  const isActiveAt = (actorId: string, row: number) =>
    activationIntervals.some(
      (iv) => iv.actorId === actorId && row >= iv.startRow && row <= iv.endRow,
    );

  const primitives: Primitive[] = [];

  // Actor headers (icon + label) and their lifelines
  actors.forEach((actor, i) => {
    const x = columnX(i);

    const headerChildren: Primitive[] = [];
    let labelY = theme.actorLabelFontSize + 4;
    if (actor.icon) {
      headerChildren.push({
        type: 'image',
        href: actor.icon,
        x: x - theme.iconSize / 2,
        y: 0,
        width: theme.iconSize,
        height: theme.iconSize,
      });
      labelY = theme.iconSize + theme.actorLabelFontSize + 4;
    }
    headerChildren.push({
      type: 'text',
      x,
      y: labelY,
      lines: actor.lines,
      fill: theme.labelColor,
      fontSize: theme.actorLabelFontSize,
      lineHeight: theme.labelLineHeight,
      fontWeight: 'bold',
      anchor: 'middle',
    });
    primitives.push({ type: 'group', id: `actor-${actor.id}-header`, children: headerChildren });

    primitives.push({
      type: 'line',
      x1: x,
      y1: lifelineTop,
      x2: x,
      y2: lifelineBottom,
      stroke: theme.lifelineStroke,
      strokeWidth: 2,
      dashed: true,
    });
  });

  // Activation bars: after the lifelines and before the arrows, so the
  //    arrows lie on top of the bars
  for (const interval of activationIntervals) {
    const i = actorIndex.get(interval.actorId);
    // Every interval's actor has a column; this only tells TypeScript so.
    if (i === undefined) continue;
    const x = columnX(i);
    const color = theme.activationColors[i % theme.activationColors.length];

    // A self-message loop is `selfLoopHalfHeight` high above and below its
    // row, so a bar that starts or ends at one runs that much further, to keep
    // the same `activationPadding` beyond the loop.
    const startMessage = messages[interval.startRow];
    const endMessage = messages[interval.endRow];
    const topExtra = startMessage.from === startMessage.to ? theme.selfLoopHalfHeight : 0;
    const bottomExtra = endMessage.from === endMessage.to ? theme.selfLoopHalfHeight : 0;

    const y1 = messageY(interval.startRow) - theme.activationPadding - topExtra;
    const y2 = messageY(interval.endRow) + theme.activationPadding + bottomExtra;
    primitives.push({
      type: 'rect',
      x: x - theme.activationWidth / 2,
      y: y1,
      width: theme.activationWidth,
      height: y2 - y1,
      fill: color,
      rx: 2,
    });
  }

  // Messages: numbered arrows + labels
  messages.forEach((message, row) => {
    const y = messageY(row);
    const marker = `${row + 1}.`;

    if (message.from === message.to) {
      // A self-message loop goes out to the right, so it starts at the right
      // edge of the actor's activation bar, when there is one. Its label is
      // left-aligned, so the step number can stay in its first line.
      const selfActive = isActiveAt(message.from, row);
      const selfX =
        columnX(columnOf(actorIndex, message.from)) + (selfActive ? theme.activationWidth / 2 : 0);
      const selfLabelLines = message.lines.map((line, i) => (i === 0 ? `${marker} ${line}` : line));
      primitives.push(...selfMessagePrimitives(selfX, y, selfLabelLines));
      return;
    }

    const fromI = columnOf(actorIndex, message.from);
    const toI = columnOf(actorIndex, message.to);
    const fromX = columnX(fromI);
    const toX = columnX(toI);
    const direction = toX > fromX ? 1 : -1;

    // An arrow starts and ends at the edge of an activation bar, when its
    // actor has one in this row, so it joins the bar.
    const fromActive = isActiveAt(message.from, row);
    const toActive = isActiveAt(message.to, row);
    const x1 = fromX + (fromActive ? direction * (theme.activationWidth / 2) : 0);
    const x2 = toX - (toActive ? direction * (theme.activationWidth / 2) : 0);

    primitives.push({
      type: 'line',
      x1,
      y1: y,
      x2,
      y2: y,
      stroke: theme.arrowStroke,
      strokeWidth: 1.5,
      dashed: message.style === 'dashed',
      arrow: true,
      arrowheadLength: theme.arrowheadLength,
      arrowheadWidth: theme.arrowheadWidth,
    });

    // The label sits above the arrow and grows upward, so its last line is
    // always `labelArrowGap` above the arrow.
    const labelTopY =
      y - theme.labelArrowGap - Math.max(0, message.lines.length - 1) * theme.labelLineHeight;
    primitives.push({
      type: 'text',
      x: (fromX + toX) / 2,
      y: labelTopY,
      lines: message.lines,
      // The step number is a `leadMarker`, not part of `lines[0]`: each line
      // is centered, and the number would push only the first line aside.
      leadMarker: marker,
      fill: theme.labelColor,
      fontSize: theme.labelFontSize,
      anchor: 'middle',
      lineHeight: theme.labelLineHeight,
      background: {
        fill: theme.labelBg,
        paddingX: theme.labelBgPaddingX,
        paddingY: theme.labelBgPaddingY,
        rx: theme.labelBgRadius,
      },
    });
  });

  return { width, height, primitives };
}

/** A message from an actor to itself: a loop out of its lifeline and back, with the label on its right. */
function selfMessagePrimitives(x: number, y: number, labelLines: string[]): Primitive[] {
  const top = y - theme.selfLoopHalfHeight;
  const bottom = y + theme.selfLoopHalfHeight;
  const out = x + theme.selfLoopWidth;

  // The label is centered on the loop, and grows up and down with its lines.
  const labelTopY = y + 4 - ((labelLines.length - 1) * theme.labelLineHeight) / 2;

  return [
    { type: 'line', x1: x, y1: top, x2: out, y2: top, stroke: theme.arrowStroke, strokeWidth: 1.5 },
    {
      type: 'line',
      x1: out,
      y1: top,
      x2: out,
      y2: bottom,
      stroke: theme.arrowStroke,
      strokeWidth: 1.5,
    },
    {
      type: 'line',
      x1: out,
      y1: bottom,
      x2: x,
      y2: bottom,
      stroke: theme.arrowStroke,
      strokeWidth: 1.5,
      arrow: true,
      arrowheadLength: theme.arrowheadLength,
      arrowheadWidth: theme.arrowheadWidth,
    },
    {
      type: 'text',
      x: out + 8,
      y: labelTopY,
      lines: labelLines,
      fill: theme.labelColor,
      fontSize: theme.labelFontSize,
      anchor: 'start',
      lineHeight: theme.labelLineHeight,
      background: {
        fill: theme.labelBg,
        paddingX: theme.labelBgPaddingX,
        paddingY: theme.labelBgPaddingY,
        rx: theme.labelBgRadius,
      },
    },
  ];
}

/** The column of an actor; the parser declares every actor a message uses. */
function columnOf(actorIndex: Map<string, number>, actorId: string): number {
  const column = actorIndex.get(actorId);
  if (column === undefined) throw new Error(`Sequence diagram: unknown actor "${actorId}".`);
  return column;
}

/**
 * The activation bars of each actor, from where the messages are; solid or
 * dashed arrows make no difference.
 *
 * An actor's bar runs from its first to its last message, also through rows
 * without it, but it breaks at a message between two other actors that
 * crosses its lifeline. The actors on the far left and right are never
 * crossed, so they have one bar.
 */
function computeActivationIntervals(
  messages: SequenceDiagramAst['messages'],
  actorIndex: Map<string, number>,
): ActivationInterval[] {
  const intervals: ActivationInterval[] = [];

  for (const [actorId, col] of actorIndex) {
    const touchRows: number[] = [];
    messages.forEach((message, row) => {
      if (message.from === actorId || message.to === actorId) touchRows.push(row);
    });
    if (touchRows.length === 0) continue;

    const firstRow = touchRows[0];
    const lastRow = touchRows[touchRows.length - 1];
    const touchSet = new Set(touchRows);

    let segment: { startRow: number; endRow: number } | null = null;

    for (let row = firstRow; row <= lastRow; row++) {
      if (touchSet.has(row)) {
        if (segment === null) segment = { startRow: row, endRow: row };
        else segment.endRow = row;
        continue;
      }

      const message = messages[row];
      const fromCol = columnOf(actorIndex, message.from);
      const toCol = columnOf(actorIndex, message.to);
      const crosses = Math.min(fromCol, toCol) < col && col < Math.max(fromCol, toCol);
      if (crosses && segment !== null) {
        intervals.push({ actorId, ...segment });
        segment = null;
      }
    }

    if (segment !== null) {
      intervals.push({ actorId, ...segment });
    }
  }

  return intervals;
}
