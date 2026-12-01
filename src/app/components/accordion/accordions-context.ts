/*
 * The context through which `Accordions` gives its group name to the
 * accordions inside it.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { createContext } from 'react';

/**
 * The group of an `Accordion` inside `Accordions`; without one, there is no
 * context. `name` becomes `<details name="...">`: the browser closes the
 * other `<details>` with the same name when one opens. `Accordions` makes it
 * with `useId()`, so two groups on a page never share one.
 */
export interface AccordionsGroupContext {
  name: string;
}

export const AccordionsContext = createContext<AccordionsGroupContext | null>(null);
