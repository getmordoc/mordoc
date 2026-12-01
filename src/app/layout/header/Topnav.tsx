/*
 * The top navigation in the header: a link for each section.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { NavLink, useLocation } from 'react-router';
import { useMordocData } from '../../data-context.js';
import { detectCurrentLang, buildLangPrefix, resolveLabel } from '../../lang-utils.js';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import styles from './Topnav.module.css';

/** A link for each section of the top navigation; the current one is marked. */
export function Topnav() {
  const { navigation, language, site, translations } = useMordocData();
  const { pathname } = useLocation();
  const t = useUiStrings();

  if (navigation.kind !== 'topnav') return null;

  const currentLang = detectCurrentLang(pathname, language, site.defaultLanguage);
  const prefix = buildLangPrefix(currentLang, site.defaultLanguage);

  return (
    <nav className={styles.topnav} aria-label={t.nav.topNavigationLabel}>
      {navigation.topnav.map((item) => (
        <NavLink
          key={item.path}
          to={`${prefix}${item.path}`}
          className={({ isActive }) => (isActive ? `${styles.link} ${styles.active}` : styles.link)}
        >
          {resolveLabel(item.label, currentLang, site.defaultLanguage, translations)}
        </NavLink>
      ))}
    </nav>
  );
}
