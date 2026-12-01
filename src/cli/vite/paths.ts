/*
 * The folders of the Mordoc package itself, for Vite.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * The root of the Mordoc package, wherever it is installed. This file is
 * compiled to `dist/cli/vite/paths.js`, three folders below the root.
 */
export function getPackageRoot(): string {
  return path.resolve(fileURLToPath(import.meta.url), '../../../..');
}

/**
 * The app's source folder in the Mordoc package, Vite's `root` in the dev
 * server and the build. The site's own data comes in through the plugin's
 * virtual modules.
 */
export function getMordocAppRoot(): string {
  return path.join(getPackageRoot(), 'src', 'app');
}
