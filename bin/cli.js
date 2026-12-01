#!/usr/bin/env node
/*
 * The `mordoc` command: runs `mordoc dev` or `mordoc build`.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

// Plain JavaScript, so Node can run it without a build step. The commands
// themselves are in the compiled code in dist/.

import { runDevCommand } from '../dist/cli/dev/index.js';
import { runBuildCommand } from '../dist/cli/build/index.js';

const command = process.argv[2];
const verbose = process.argv.includes('--verbose');

if (command === 'dev') {
  try {
    await runDevCommand({ projectRoot: process.cwd(), verbose });
  } catch (err) {
    console.error('\n✘ Dev server failed to start:\n');
    console.error(err.message);
    process.exit(1);
  }
} else if (command === 'build') {
  try {
    await runBuildCommand({ projectRoot: process.cwd(), verbose });
  } catch (err) {
    console.error('\n✘ Build failed:\n');
    // Content errors are already listed for the author; a stack trace would
    // only bury them.
    console.error(err.name === 'ValidationFailedError' ? err.message : (err.stack ?? err.message));
    process.exit(1);
  }
} else {
  console.log('Usage: mordoc <command> [--verbose]');
  console.log('\nCommands:');
  console.log('  dev      Start the Mordoc dev server');
  console.log('  build    Render the project to static HTML in dist/');
  console.log('\nOptions:');
  console.log('  --verbose    Print full detail instead of collapsed summaries');
  process.exit(1);
}
