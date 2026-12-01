/*
 * Prints the progress of `mordoc dev` and `mordoc build`: a line with a
 * spinner for each step, and the sizes and times in the summary.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { performance } from 'node:perf_hooks';

/** False when the output goes to a file or a CI log, which shows no spinner. */
const isTTY = process.stdout.isTTY === true;

const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const SPINNER_INTERVAL_MS = 80;
const GREEN = '\x1b[32m';
const RESET = '\x1b[0m';

function checkmark(): string {
  return isTTY ? `${GREEN}✓${RESET}` : '✓';
}

export function formatElapsed(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`;
}

export interface StepHandle {
  /** Changes the text of the step; does nothing without a terminal. */
  update(text: string): void;
  /** Ends the step with a green checkmark and its time. */
  done(text: string): void;
}

/**
 * Stops the spinner of the running step. Only one step shows at a time, so a
 * new step, also one inside another, stops the spinner before it, and two
 * spinners never draw on the same line.
 */
let stopActiveSpinner: (() => void) | null = null;

/**
 * Starts the line of a step. In a terminal it shows a spinner with `text...`,
 * and `done()` turns it into a green `✓ text (Xms)`. Without a terminal, such
 * as in a CI log, only the `done()` line is printed, so a log gets one line
 * for each step.
 */
export function beginStep(text: string, options: { indent?: string } = {}): StepHandle {
  const indent = options.indent ?? '';
  const start = performance.now();

  stopActiveSpinner?.();
  stopActiveSpinner = null;

  if (!isTTY) {
    return {
      update() {},
      done(next: string) {
        process.stdout.write(
          `${indent}${checkmark()} ${next} (${formatElapsed(performance.now() - start)})\n`,
        );
      },
    };
  }

  let frame = 0;
  let label = text;
  const render = () =>
    process.stdout.write(`\r\x1b[K${indent}${SPINNER_FRAMES[frame]} ${label}...`);
  render();

  const timer = setInterval(() => {
    frame = (frame + 1) % SPINNER_FRAMES.length;
    render();
  }, SPINNER_INTERVAL_MS);
  // A step that never ends must not keep the process running.
  timer.unref();

  const stop = () => clearInterval(timer);
  stopActiveSpinner = stop;

  return {
    update(next: string) {
      label = next;
      render();
    },
    done(next: string) {
      stop();
      if (stopActiveSpinner === stop) stopActiveSpinner = null;
      const line = `${indent}${checkmark()} ${next} (${formatElapsed(performance.now() - start)})`;
      process.stdout.write(`\r\x1b[K${line}\n`);
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
