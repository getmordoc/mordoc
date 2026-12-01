/*
 * A link in a page, from `[text](url)` or the `link` tag.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { Link } from 'react-router';
import type React from 'react';

interface ContentLinkProps {
  href: string;
  title?: string;
  children?: React.ReactNode;
}

function isExternal(href: string) {
  return href.startsWith('http://') || href.startsWith('https://') || href.startsWith('//');
}

/**
 * Opens a page of the site with React Router, without loading it again, and
 * another site in a new tab. A link to a heading (`#id`) stays a plain `<a>`.
 */
export function ContentLink({ href, title, children }: ContentLinkProps) {
  if (href.startsWith('#')) {
    return (
      <a href={href} title={title}>
        {children}
      </a>
    );
  }

  if (isExternal(href)) {
    return (
      <a href={href} title={title} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }

  return (
    <Link to={href} title={title}>
      {children}
    </Link>
  );
}

export default ContentLink;
