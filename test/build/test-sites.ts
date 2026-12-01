/*
 * Builds and copies the test sites in `test/build/`, for the build tests.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { TestContext } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The Mordoc command line of this repository. */
export const cli = fileURLToPath(new URL('../../bin/cli.js', import.meta.url));

/**
 * A reported problem, as Mordoc prints it: `file:line  level  message`, or
 * `level  message` for a problem that isn't about one file.
 */
const PROBLEM_LINE = /^(?:\S+ {2})?(?:debug|info|warning|error|critical) {2}.+$/;

/** The problems in what Mordoc printed. */
export function problemsIn(output: string): string[] {
  return output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => PROBLEM_LINE.test(line));
}

export interface BuildResult {
  exitCode: number | null;
  output: string;
  problems: string[];
}

/** Builds the site in `dir` with the Mordoc command line and collects the reported problems. */
export function build(dir: string, options: string[] = []): BuildResult {
  const result = spawnSync(process.execPath, [cli, 'build', ...options], {
    cwd: dir,
    encoding: 'utf-8',
  });
  // Node could not start the build at all, so there is no output to compare.
  if (result.error) throw result.error;
  const output = `${result.stdout}\n${result.stderr}`;
  return { exitCode: result.status, output, problems: problemsIn(output) };
}

/** A test site in `test/build/`. */
export const testSite = (name: string): string =>
  fileURLToPath(new URL(`./${name}`, import.meta.url));

/**
 * Copies a test site, without its build output, to a folder that is removed
 * when the test ends. Gives the folder's real path, as Mordoc sees it: on
 * macOS the temporary folder is a link.
 */
export function copySite(t: TestContext, name: string): string {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), `mordoc-${name}-`)));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const skipped = new Set(['dist', 'node_modules']);
  cpSync(testSite(name), dir, {
    recursive: true,
    filter: (source) => !skipped.has(path.basename(source)),
  });
  return dir;
}
