/*
 * Collects the warnings and errors of the API stages, and prints them in one
 * go at the end.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

// What is wrong stops the build (`fail`), such as a broken link or a spec
// that can't be built; what is missing warns (`warn`), such as a missing
// description or an operation the navigation leaves out. `strict: true` in
// config/api.yaml makes every warning an error, in one place, and never
// makes an error a warning.

/**
 * A warning: one line, or a `summary` with a `detail`, such as the list of
 * fields, that `flush()` shows only with `--verbose`, so a large API doesn't
 * hide the summary under many lines.
 */
export type WarnInput = string | { summary: string; detail: string };

interface WarningRecord {
  summary: string;
  detail?: string;
}

export class Diagnostics {
  // By summary, so a problem found twice is reported once, in the order found.
  private readonly warnings = new Map<string, WarningRecord>();
  private readonly errors = new Set<string>();

  constructor(private readonly strict: boolean) {}

  /** Records something missing. It stops the build only with `strict`. */
  warn(input: WarnInput): void {
    const record = typeof input === 'string' ? { summary: input } : input;
    this.warnings.set(record.summary, record);
  }

  /** Records something wrong, which would break the built site. */
  fail(message: string): void {
    this.errors.add(message);
  }

  get hasErrors(): boolean {
    return this.errors.size > 0 || (this.strict && this.warnings.size > 0);
  }

  /**
   * True when something wrong was recorded, whatever `strict` is. Unlike
   * {@link hasErrors}, it says whether the next stages can trust the data: a
   * spec that didn't load has no operations, so every `operation` item would
   * look broken, and the real cause would get lost among those errors.
   */
  get hasFailures(): boolean {
    return this.errors.size > 0;
  }

  /**
   * Prints the warnings, throws when something stops the build, and gives the
   * number of warnings. It runs once, at the end of the API stages, so the
   * author sees every problem at once.
   *
   * A warning with a `detail` shows `— see --verbose`, and with `verbose` its
   * detail under it.
   */
  flush(options: { verbose?: boolean } = {}): number {
    const verbose = options.verbose ?? false;
    const count = this.warnings.size;

    if (count > 0 && !this.strict) {
      for (const { summary, detail } of this.warnings.values()) {
        if (detail && verbose) {
          console.warn(`⚠ ${summary}\n${detail}`);
        } else if (detail) {
          console.warn(`⚠ ${summary} — see --verbose`);
        } else {
          console.warn(`⚠ ${summary}`);
        }
      }
    }

    if (!this.hasErrors) return count;

    const fullText = ({ summary, detail }: WarningRecord) =>
      detail ? `${summary}\n${detail}` : summary;

    const parts: string[] = [];
    if (this.errors.size > 0) {
      parts.push(
        `API reference build failed:\n${[...this.errors].map((e) => `  ✗ ${e}`).join('\n')}`,
      );
    }
    if (this.strict && this.warnings.size > 0) {
      parts.push(
        `API reference warnings (escalated by "strict: true" in config/api.yaml):\n` +
          [...this.warnings.values()].map((w) => `  ✗ ${fullText(w)}`).join('\n'),
      );
    }
    throw new Error(parts.join('\n\n'));
  }
}
