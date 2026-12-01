/*
 * The links on the right side of the header, from headernav.yaml.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/button/Button.js';
import type { HeaderLink } from '../../../types/navigation.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import styles from './HeaderLinks.module.css';

function EllipsisIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      style={{ width: 20, height: 20 }}
    >
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

function isExternal(path: string) {
  return path.startsWith('http://') || path.startsWith('https://') || path.startsWith('//');
}

/**
 * One link of headernav.yaml: plain text for `link`, a `Button` for `primary`
 * and `secondary`. A link to another site opens in a new tab.
 */
function HeaderLinkItem({ item }: { item: HeaderLink }) {
  const variant = item.variant ?? 'link';

  if (variant === 'primary' || variant === 'secondary') {
    return (
      <Button path={item.path} variant={variant}>
        {item.label}
      </Button>
    );
  }

  if (isExternal(item.path)) {
    return (
      <a href={item.path} className={styles.headerLink} target="_blank" rel="noopener noreferrer">
        {item.label}
      </a>
    );
  }

  return (
    <Link to={item.path} className={styles.headerLink}>
      {item.label}
    </Link>
  );
}

/**
 * The '...' button on a small screen, which opens a list of the links; a
 * click outside it closes the list. A wide screen shows the links in a row.
 */
function HeaderLinksOverflowMenu({ links }: { links: HeaderLink[] }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const t = useUiStrings();

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div className={styles.headerLinksMenu} ref={wrapperRef}>
      <button
        type="button"
        className={styles.headerLinksMenuBtn}
        onClick={() => setOpen((o) => !o)}
        aria-label={t.nav.moreLinksLabel}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <EllipsisIcon />
      </button>
      {open && (
        <div className={styles.headerLinksDropdown} role="menu">
          {links.map((item) => {
            if (isExternal(item.path)) {
              return (
                <a
                  key={item.path}
                  href={item.path}
                  className={styles.dropdownItem}
                  target="_blank"
                  rel="noopener noreferrer"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </a>
              );
            }

            return (
              <Link
                key={item.path}
                to={item.path}
                className={styles.dropdownItem}
                role="menuitem"
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The links of headernav.yaml: a row on a wide screen, a '...' menu on a phone, nothing without links. */
export function HeaderLinks({ links }: { links: HeaderLink[] }) {
  if (links.length === 0) return null;

  return (
    <>
      {/* A wide screen: the links in a row */}
      <div className={styles.headerLinks}>
        {links.map((item) => (
          <HeaderLinkItem key={item.path} item={item} />
        ))}
      </div>
      {/* A phone: the '...' menu */}
      <HeaderLinksOverflowMenu links={links} />
    </>
  );
}
