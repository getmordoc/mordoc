/*
 * The `button` tag: a link that looks like a button.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { Link } from 'react-router';
import type React from 'react';
import styles from './Button.module.css';

interface ButtonProps {
  path: string;
  variant?: 'primary' | 'secondary';
  /** Force a full document load instead of a client-side navigation. Internal paths only. */
  reloadDocument?: boolean;
  children?: React.ReactNode;
}

function isExternal(path: string) {
  return path.startsWith('http://') || path.startsWith('https://') || path.startsWith('//');
}

/**
 * A link that looks like a button, on any page: React Router's `Link` for a
 * path in the site, and a new tab for another site. Markdoc puts its text in
 * a `<p>`, which the CSS hides with `display: contents`. Its attribute is
 * `path`, not `href`, as in the navigation files and on cards.
 */
export function Button({ path, variant = 'primary', reloadDocument, children }: ButtonProps) {
  const className = `${styles.button} ${styles[variant]}`;

  if (isExternal(path)) {
    return (
      <a
        href={path}
        className={className}
        target="_blank"
        rel="noopener noreferrer"
        data-pagefind-ignore
      >
        {children}
      </a>
    );
  }

  return (
    <Link to={path} className={className} reloadDocument={reloadDocument} data-pagefind-ignore>
      {children}
    </Link>
  );
}

export default Button;
