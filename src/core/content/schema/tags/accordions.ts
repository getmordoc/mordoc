/*
 * The Markdoc schema of the `accordions` tag: a group of accordions of which
 * one is open at a time.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Schema } from '@markdoc/markdoc';

/**
 * A group of `accordion` tags: opening one closes the others.
 *
 * ```
 * {% accordions %}
 *   {% accordion title="..." %}...{% /accordion %}
 *   {% accordion title="..." %}...{% /accordion %}
 * {% /accordions %}
 * ```
 */
export const accordions: Schema = {
  render: 'Accordions',
  inline: false,
  children: ['tag'],
};
