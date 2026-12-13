/*
 * Builds and copies the test sites in `test/build/`, and reads what they are
 * expected to report, for the build tests.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { after, type TestContext } from 'node:test';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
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

/** A line of a stack trace. */
export const STACK_LINE = /^\s+at /m;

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
 * Reads the lines a test site is expected to report, from its `expected.txt`,
 * one per line, whatever the line endings.
 */
export function expectedProblems(dir: string): string[] {
  return readFileSync(path.join(dir, 'expected.txt'), 'utf-8')
    .split(/\r?\n/)
    .filter((line) => line !== '');
}

/** The lines sorted, so the order in which Mordoc reports the problems doesn't matter. */
export const sorted = (lines: string[]): string[] => [...lines].sort();

/** The cleanups of each running test, in the order they were registered. */
const cleanups = new WeakMap<TestContext, (() => unknown)[]>();

/**
 * Runs `cleanup` when the test ends. Unlike `t.after`, the cleanups of a test
 * run in the reverse order of their registration, so what was made last is
 * undone first, and a cleanup that fails doesn't keep the others from running;
 * the test then fails with the first error.
 */
export function whenTestEnds(t: TestContext, cleanup: () => unknown): void {
  let registered = cleanups.get(t);
  if (!registered) {
    const list: (() => unknown)[] = [];
    registered = list;
    cleanups.set(t, list);
    t.after(async () => {
      const errors: unknown[] = [];
      for (const run of [...list].reverse()) {
        try {
          await run();
        } catch (error) {
          errors.push(error);
        }
      }
      if (errors.length > 0) throw errors[0];
    });
  }
  registered.push(cleanup);
}

/**
 * Copies a test site, without its build output, to a new temporary folder.
 * Gives the folder's real path, as Mordoc sees it: on macOS the temporary
 * folder is a link.
 */
function copyToTemporaryFolder(name: string): string {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), `mordoc-${name}-`)));
  const skipped = new Set(['dist', 'node_modules']);
  cpSync(testSite(name), dir, {
    recursive: true,
    filter: (source) => !skipped.has(path.basename(source)),
  });
  return dir;
}

/** Removes a copied test site. */
const removeCopy = (dir: string) => rmSync(dir, { recursive: true, force: true });

/** Copies a test site, as `copyToTemporaryFolder` does, for one test; the copy is removed when the test ends. */
export function copySite(t: TestContext, name: string): string {
  const dir = copyToTemporaryFolder(name);
  whenTestEnds(t, () => removeCopy(dir));
  return dir;
}

/**
 * Copies a test site, as `copyToTemporaryFolder` does, for all tests of the
 * file that calls it; the copy is removed when they have run. Only for tests
 * that read the copy and change nothing in it.
 */
export function copySiteForAllTests(name: string): string {
  const dir = copyToTemporaryFolder(name);
  after(() => removeCopy(dir));
  return dir;
}
