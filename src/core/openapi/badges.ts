/*
 * The badges a writer can put on a field of an API page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/**
 * The one badge with a meaning of its own. OpenAPI can't express every rule
 * for when a field is required, so a writer marks such a field
 * `conditional`, which has its own style and needs an explanation (see
 * `checkConditionalBadges`). It is found in any letter case, and written in
 * lowercase.
 */
export const CONDITIONAL_BADGE = 'conditional';
