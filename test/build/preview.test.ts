/*
 * Tests `mordoc dev`, the preview: the problems it reports when it starts
 * and after a change, and what it serves after a change.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { test } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  cli,
  copySite,
  expectedProblems,
  problemsIn,
  sorted,
  STACK_LINE,
  whenTestEnds,
} from './test-sites.ts';

/** What the preview prints when it is up, after the problems of its first run. */
const PREVIEW_UP = /Mordoc dev server is up\s+→ (http:\/\/localhost:\d+)/;

/** What the preview prints when it has handled a change, after the problems of that change. */
const CHANGE_HANDLED = /back in sync|watch update failed/;

interface Preview {
  /** The problems printed when the preview started. */
  startProblems: string[];
  /** Makes a change in the site, and gives what the preview prints for it. */
  printedAfter: (change: () => void) => Promise<string>;
  /** Says whether the preview still serves the site. */
  answers: () => Promise<boolean>;
  /** Gives what the preview serves at a path, such as a module. */
  served: (servedPath: string) => Promise<string>;
}

/**
 * Starts `mordoc dev` on the site in `dir`; it stops when the test ends. The
 * preview prints its problems and the line that ends them to stdout, so they
 * arrive in order.
 */
async function startPreview(t: TestContext, dir: string): Promise<Preview> {
  const server = spawn(process.execPath, [cli, 'dev'], { cwd: dir });
  // Windows deletes the folder only once the process has ended.
  whenTestEnds(t, async () => {
    if (server.exitCode !== null || server.signalCode !== null) return;
    const exited = once(server, 'exit');
    server.kill();
    await exited;
  });
  let output = '';
  // Only read when the preview stops, to say why.
  let errorOutput = '';
  server.stderr.on('data', (data: Buffer) => {
    errorOutput += data.toString();
  });
  const onOutput = new Set<() => void>();
  server.stdout.on('data', (data: Buffer) => {
    output += data.toString();
    for (const check of onOutput) check();
  });

  /**
   * Gives what the preview printed from `start` on, as soon as it matches
   * `pattern`. Fails when the preview stops first; a preview that hangs is
   * stopped by the test's timeout.
   */
  const printedUntil = (pattern: RegExp, start: number): Promise<string> =>
    new Promise((resolve, reject) => {
      const stopListening = () => {
        onOutput.delete(check);
        server.off('exit', onExit);
      };
      const check = () => {
        const printed = output.slice(start);
        if (!pattern.test(printed)) return;
        stopListening();
        resolve(printed);
      };
      const onExit = () => {
        stopListening();
        reject(new Error(`The preview stopped:\n${output}\n${errorOutput}`));
      };
      onOutput.add(check);
      server.on('exit', onExit);
      check();
    });

  const started = await printedUntil(PREVIEW_UP, 0);
  const [, address] = PREVIEW_UP.exec(started) ?? [];

  return {
    startProblems: problemsIn(started),
    printedAfter: async (change) => {
      const start = output.length;
      change();
      return printedUntil(CHANGE_HANDLED, start);
    },
    answers: async () => (await fetch(address)).ok,
    served: async (servedPath) => (await fetch(`${address}${servedPath}`)).text(),
  };
}

/**
 * The navigation the preview serves, as Vite serves a virtual module. It
 * uses Vite's own name for the module, because the preview shows the
 * navigation only in a browser; the test breaks if that name changes.
 */
const NAVIGATION_MODULE = '/@id/__x00__virtual:mordoc/navigation';

test('the preview reports each problem once, when it starts and after a change', {
  timeout: 60_000,
}, async (t) => {
  const dir = copySite(t, 'errors');
  const preview = await startPreview(t, dir);
  assert.deepEqual(sorted(preview.startProblems), sorted(expectedProblems(dir)));

  const page = path.join(dir, 'content/en/unknown-tag.md');
  const saved = await preview.printedAfter(() =>
    writeFileSync(page, `${readFileSync(page, 'utf-8')}\n{% box %}Text{% /box %}\n`),
  );
  const boxProblem = "content/en/unknown-tag.md:9  critical  Undefined tag: 'box'";
  assert.deepEqual(problemsIn(saved), [
    "content/en/unknown-tag.md:5  critical  Undefined tag: 'banner'",
    boxProblem,
  ]);

  const apiRegistry = path.join(dir, 'config/api.yaml');
  const failed = await preview.printedAfter(() =>
    writeFileSync(
      apiRegistry,
      `${readFileSync(apiRegistry, 'utf-8')}  - id: gone\n    spec: missing.yaml\n`,
    ),
  );
  const apiProblem = 'error  API reference build failed:';
  assert.deepEqual(
    sorted(problemsIn(failed)),
    sorted([...expectedProblems(dir), boxProblem, apiProblem]),
  );
  assert.ok(await preview.answers());
});

test('the preview lists an error once, without a stack, when a quick update fails', {
  timeout: 60_000,
}, async (t) => {
  const dir = copySite(t, 'errors');
  const preview = await startPreview(t, dir);

  // A saved site.json is reloaded by a quick update, which throws on invalid
  // JSON; the full run that follows stops at the same error, before the pages.
  const siteConfig = path.join(dir, 'config/site.json');
  const failed = await preview.printedAfter(() => writeFileSync(siteConfig, '{'));
  assert.deepEqual(problemsIn(failed), [`error  Failed to parse ${siteConfig}: Invalid JSON.`]);
  assert.doesNotMatch(failed, STACK_LINE);
  assert.ok(await preview.answers());
});

test('the preview reports the links in a navigation file again after it is saved', {
  timeout: 60_000,
}, async (t) => {
  const dir = copySite(t, 'links');
  const preview = await startPreview(t, dir);
  assert.deepEqual(preview.startProblems, []);

  const header = path.join(dir, 'config/navigation/headernav.yaml');
  const saved = await preview.printedAfter(() =>
    writeFileSync(header, '- label: Old page\n  path: /old-page\n'),
  );
  assert.deepEqual(problemsIn(saved), [
    "config/navigation/headernav.yaml  error  The link '/old-page' leads to no page.",
  ]);
});

test('the preview keeps the links to API pages in the navigation after a translation is saved', {
  timeout: 60_000,
}, async (t) => {
  const dir = copySite(t, 'links');
  const preview = await startPreview(t, dir);
  const apiItem = '"operation":"listItems","path":"/api/shop/list-items"';
  assert.ok((await preview.served(NAVIGATION_MODULE)).includes(apiItem));

  const translations = path.join(dir, 'config/navigation/translations/pt-BR.yaml');
  await preview.printedAfter(() =>
    writeFileSync(translations, `${readFileSync(translations, 'utf-8')}Home: Início\n`),
  );
  assert.ok((await preview.served(NAVIGATION_MODULE)).includes(apiItem));
});
