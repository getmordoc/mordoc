/*
 * The side navigation, and the top navigation in the mobile menu.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type React from 'react';
import { useState, useEffect, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useMordocData } from '../../data-context.js';
import {
  detectCurrentLang,
  buildLangPrefix,
  stripLangPrefix,
  resolveLabel,
  applyLangToSidenav,
} from '../../lang-utils.js';
import { samePath } from '../../path-utils.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import type { SidenavConfig, SidenavItem } from '../../../types/navigation.js';
import styles from './Sidenav.module.css';

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function groupContainsActive(items: SidenavConfig, activePath: string): boolean {
  return items.some(
    (item) =>
      (item.path !== undefined && samePath(item.path, activePath)) ||
      (item.children !== undefined && groupContainsActive(item.children, activePath)),
  );
}

/**
 * Scrolls the box the link scrolls in, and nothing else, so the link is in its
 * middle. A link that is already fully in view stays where it is.
 */
function revealCurrentLink(link: HTMLElement) {
  let area = link.parentElement;
  while (area && !['auto', 'scroll'].includes(getComputedStyle(area).overflowY)) {
    area = area.parentElement;
  }
  if (!area) return;

  const areaBox = area.getBoundingClientRect();
  const linkBox = link.getBoundingClientRect();
  if (linkBox.top >= areaBox.top && linkBox.bottom <= areaBox.bottom) return;
  area.scrollTop += linkBox.top - areaBox.top - (area.clientHeight - linkBox.height) / 2;
}

function SidenavList({
  items,
  depth = 0,
  onNavigate,
}: {
  items: SidenavConfig;
  depth?: number;
  onNavigate?: () => void;
}) {
  return (
    <ul className={styles.menu}>
      {items.map((item, i) => (
        <SidenavNode key={i} item={item} depth={depth} onNavigate={onNavigate} />
      ))}
    </ul>
  );
}

function SidenavNode({
  item,
  depth,
  onNavigate,
}: {
  item: SidenavItem;
  depth: number;
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const isGroupActive = item.children
    ? groupContainsActive(item.children, location.pathname)
    : false;
  const isLabelActive = item.path ? samePath(location.pathname, item.path) : false;
  const [open, setOpen] = useState(isGroupActive || isLabelActive || item.expanded === true);

  useEffect(() => {
    if (isGroupActive || isLabelActive) setOpen(true);
  }, [isGroupActive, isLabelActive]);

  // The link of the current page: a page link or a linked category title.
  const currentLinkRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (isLabelActive && currentLinkRef.current) revealCurrentLink(currentLinkRef.current);
  }, [isLabelActive]);

  // A page.
  if (item.path && !item.children) {
    return (
      <li className={styles.menuItem}>
        <Link
          ref={currentLinkRef}
          to={item.path}
          onClick={onNavigate}
          aria-current={isLabelActive ? 'page' : undefined}
          className={`${styles.navLink}${isLabelActive ? ` ${styles.navLinkActive}` : ''}`}
        >
          {item.label}
        </Link>
      </li>
    );
  }

  // A category that is also a page: one click opens the page and the category.
  if (item.path && item.children) {
    const path = item.path;
    function handleLinkedGroupClick(e: React.MouseEvent<HTMLAnchorElement>) {
      e.preventDefault();
      if (isLabelActive && open) {
        setOpen(false);
      } else {
        setOpen(true);
        if (!isLabelActive) navigate(path);
      }
    }

    return (
      <li className={styles.menuItem}>
        <a
          ref={currentLinkRef}
          href={item.path}
          onClick={handleLinkedGroupClick}
          aria-expanded={open}
          className={
            isLabelActive
              ? `${styles.linkedGroupLabel} ${styles.linkActive}`
              : styles.linkedGroupLabel
          }
        >
          <span>{item.label}</span>
          <ChevronIcon open={open} />
        </a>
        {open && (
          <div className={styles.groupContent}>
            <SidenavList items={item.children} depth={depth + 1} onNavigate={onNavigate} />
          </div>
        )}
      </li>
    );
  }

  // A category without a page: the row opens and closes it.
  return (
    <li className={styles.menuItem}>
      <button
        type="button"
        className={styles.groupLabelTrigger}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className={styles.groupLabelText}>{item.label}</span>
        <ChevronIcon open={open} />
      </button>
      {open && item.children && (
        <div className={styles.groupContent}>
          <SidenavList items={item.children} depth={depth + 1} onNavigate={onNavigate} />
        </div>
      )}
    </li>
  );
}

function resolveActiveSidenav(
  navigation: ReturnType<typeof useMordocData>['navigation'],
  contentPath: string,
): SidenavConfig {
  if (navigation.kind === 'sidenav') return navigation.sidenav;

  const match = navigation.topnav
    .filter((item) => samePath(contentPath, item.path) || contentPath.startsWith(`${item.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];

  return match?.sidenav ?? [];
}

/**
 * The sections of the top navigation in the mobile menu; hidden on a wide
 * screen, where `Topnav` shows them. Nothing without a top navigation.
 */
export function MobileTopnavSection({ onNavigate }: { onNavigate?: () => void } = {}) {
  const { navigation, language, site, translations } = useMordocData();
  const { pathname } = useLocation();

  if (navigation.kind !== 'topnav') return null;

  const currentLang = detectCurrentLang(pathname, language, site.defaultLanguage);
  const prefix = buildLangPrefix(currentLang, site.defaultLanguage);

  return (
    <div className={styles.mobileTopnav}>
      <ul className={styles.menu}>
        {navigation.topnav.map((item) => (
          <li key={item.path} className={styles.menuItem}>
            <NavLink
              to={`${prefix}${item.path}`}
              onClick={onNavigate}
              className={({ isActive }) =>
                isActive ? `${styles.navLink} ${styles.navLinkActive}` : styles.navLink
              }
            >
              {resolveLabel(item.label, currentLang, site.defaultLanguage, translations)}
            </NavLink>
          </li>
        ))}
      </ul>
      <hr className={styles.mobileTopnavDivider} />
    </div>
  );
}

/** The side navigation of the current page's section, or of the whole site. */
export function Sidenav({ onNavigate }: { onNavigate?: () => void } = {}) {
  const { navigation, language, site, translations } = useMordocData();
  const { pathname } = useLocation();
  const t = useUiStrings();

  const currentLang = detectCurrentLang(pathname, language, site.defaultLanguage);
  const contentPath = stripLangPrefix(pathname, currentLang, site.defaultLanguage);
  const sidenav = resolveActiveSidenav(navigation, contentPath);

  if (sidenav.length === 0) {
    return <nav className={styles.sidenav} aria-label={t.nav.sideNavigationLabel} />;
  }

  const prefix = buildLangPrefix(currentLang, site.defaultLanguage);
  const processedSidenav = applyLangToSidenav(
    sidenav,
    prefix,
    currentLang,
    site.defaultLanguage,
    translations,
  );

  return (
    <nav className={styles.sidenav} aria-label={t.nav.sideNavigationLabel}>
      <SidenavList items={processedSidenav} depth={0} onNavigate={onNavigate} />
    </nav>
  );
}
