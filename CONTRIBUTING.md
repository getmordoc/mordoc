# Contributing to Mordoc

## Comments

Every `.ts`, `.tsx`, `.js` and `.css` file in `src/`, `bin/` and `test/` starts with this header:

```ts
/*
 * What the file is for, in one or two sentences.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */
```

The header is a `/* */` comment, so editors don't show it as the documentation of the code below it. `npm test` fails when a file has no header.

- A comment on a function, class, type or constant is a `/** */` comment directly above it, so editors show it.
- A comment inside the code, about a line or a block, is a `//` comment.
- Code without a comment is fine. Add a comment only when it says something the code doesn't: why the code is the way it is, or what a reader can't see in it.
- A comment says what the code does now. When you change the code, change its comments too.
- Write comments in short, plain sentences.
- Mark a section of a file with a plain comment with its title, such as `/* Body */`, without lines of dashes or equal signs.
