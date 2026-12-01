/*
 * Parses the text of a `sequence-diagram` code block into its actors and
 * messages.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/*
 * The syntax:
 *
 *   # a comment
 *   actor <id> [as "<label>"] [icon=<path>]
 *   <from> -> <to>: <message text>      (a solid arrow: a call)
 *   <from> --> <to>: <message text>     (a dashed arrow: an answer)
 *
 * A `\n` in a message or in an actor's label starts a new line; text never
 * wraps by itself. An actor doesn't need an `actor` line: one that only shows
 * up in a message gets its id as label. The actors stand in the order they
 * first show up. `icon` is a file of the site, such as `/icons/customer.svg`.
 */

export interface Actor {
  id: string;
  /** The name in the actor's header, split at the author's literal `\n` line breaks. Always at least one entry. */
  lines: string[];
  icon?: string;
}

export type ArrowStyle = 'solid' | 'dashed';

export interface Message {
  from: string;
  to: string;
  /** Rendered label, pre-split on the author's literal `\n` line breaks. Always at least one entry. */
  lines: string[];
  style: ArrowStyle;
}

export interface SequenceDiagramAst {
  actors: Actor[];
  messages: Message[];
}

/** Splits author text at literal `\n` sequences and trims each line. */
function splitLines(text: string): string[] {
  return text
    .trim()
    .split('\\n')
    .map((textLine) => textLine.trim());
}

const IDENTIFIER = '[A-Za-z_][A-Za-z0-9_]*';

/** An `actor` line. `as "<label>"` comes before `icon=<path>`, so the syntax has one order. */
const ACTOR_LINE = new RegExp(
  `^actor\\s+(${IDENTIFIER})(?:\\s+as\\s+"([^"]*)")?(?:\\s+icon=(\\S+))?\\s*$`,
);

const MESSAGE_LINE = new RegExp(`^(${IDENTIFIER})\\s*(-->|->)\\s*(${IDENTIFIER})\\s*:\\s*(.+)$`);

export function parse(content: string): SequenceDiagramAst {
  // A Map keeps the order in which actors first show up, also when an
  // `actor` line comes after a message that already used the actor.
  const actorsById = new Map<string, Actor>();
  const messages: Message[] = [];

  function ensureActor(id: string): void {
    if (!actorsById.has(id)) {
      actorsById.set(id, { id, lines: [id] });
    }
  }

  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    if (line === '' || line.startsWith('#')) continue;

    const actorMatch = ACTOR_LINE.exec(line);
    if (actorMatch) {
      const [, id, label, icon] = actorMatch;
      const existing = actorsById.get(id);
      actorsById.set(id, {
        id,
        lines: label === undefined ? (existing?.lines ?? [id]) : splitLines(label),
        icon: icon ?? existing?.icon,
      });
      continue;
    }

    const messageMatch = MESSAGE_LINE.exec(line);
    if (messageMatch) {
      const [, from, arrow, to, text] = messageMatch;
      ensureActor(from);
      ensureActor(to);
      messages.push({
        from,
        to,
        lines: splitLines(text),
        style: arrow === '-->' ? 'dashed' : 'solid',
      });
      continue;
    }

    throw new Error(
      `Invalid sequence-diagram syntax at line ${i + 1}: "${raw.trim()}"\n` +
        'Expected an actor declaration (actor <name> [as "<label>"] [icon=<path>]) ' +
        'or a message (<from> -> <to>: <text> / <from> --> <to>: <text>).',
    );
  }

  if (messages.length === 0) {
    throw new Error(
      'sequence-diagram must contain at least one message, e.g. "Alice -> Bob: Hello"',
    );
  }

  return { actors: [...actorsById.values()], messages };
}
