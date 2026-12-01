/*
 * The frame of every page: the header, the side navigation and the content
 * area, with the mobile menu and the search.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useEffect, useRef, useState } from 'react';
import { Outlet, ScrollRestoration, useLocation, useMatches, useNavigation } from 'react-router';
import { Header } from './layout/header/Header.js';
import { Sidenav, MobileTopnavSection } from './layout/sidenav/Sidenav.js';
import { SearchModal, switchPagefind } from './layout/header/SearchModal.js';
import { Skeleton } from './pages/skeleton/Skeleton.js';
import { useMordocData } from './data-context.js';
import { detectCurrentLang } from './lang-utils.js';
import type { LayoutKind } from './routes.js';
import styles from './App.module.css';

/** The width of the mobile menu, as in App.module.css. */
const MOBILE_MEDIA_QUERY = '(max-width: 767.98px)';

export function App() {
  const [sidenavOpen, setSidenavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const matches = useMatches();
  const { navigation, site, language } = useMordocData();
  const currentLang = detectCurrentLang(location.pathname, language, site.defaultLanguage);

  const routerNav = useNavigation();
  const layoutKind = (matches.at(-1)?.handle as { layout?: LayoutKind } | undefined)?.layout;
  const isLanding = layoutKind === 'landing';

  // Close the mobile menu when the page changes.
  useEffect(() => {
    setSidenavOpen(false);
  }, [location.pathname]);

  // The mobile menu only exists on a narrow screen. Close it when the window
  // gets wider, such as when a tablet turns, so its scroll lock is released.
  useEffect(() => {
    if (!sidenavOpen) return;
    const mobile = window.matchMedia(MOBILE_MEDIA_QUERY);
    const onChange = () => {
      if (!mobile.matches) setSidenavOpen(false);
    };
    mobile.addEventListener('change', onChange);
    return () => mobile.removeEventListener('change', onChange);
  }, [sidenavOpen]);

  // The current path, for the scroll lock's cleanup, without running that
  // effect again on every page.
  const pathnameRef = useRef(location.pathname);
  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  // The page doesn't scroll while the mobile menu is open. `overflow: hidden`
  // doesn't stop touch scrolling on iOS, so the body is pinned where it is,
  // and put back on closing.
  useEffect(() => {
    if (!sidenavOpen) return;
    const openedPathname = pathnameRef.current;
    const scrollY = window.scrollY;
    const { style } = document.body;
    const prev = { position: style.position, top: style.top, left: style.left, right: style.right };
    style.position = 'fixed';
    style.top = `-${scrollY}px`;
    style.left = '0';
    style.right = '0';
    return () => {
      style.position = prev.position;
      style.top = prev.top;
      style.left = prev.left;
      style.right = prev.right;
      // Only when the menu closed without a new page: on a new page,
      // <ScrollRestoration> scrolls, and the old place would fight it.
      if (pathnameRef.current === openedPathname) {
        window.scrollTo(0, scrollY);
      }
    };
  }, [sidenavOpen]);

  // Sets <html lang> and loads the Pagefind index of the language, at the
  // start and on every change of language.
  useEffect(() => {
    document.documentElement.lang = currentLang;
    if (!import.meta.env.DEV) {
      const hasMultiLang = language !== null && language.languages.length > 1;
      const indexPath = hasMultiLang
        ? `/pagefind-${currentLang}/pagefind.js`
        : '/pagefind/pagefind.js';
      switchPagefind(indexPath);
    }
  }, [currentLang, language]);

  // Cmd+K or Ctrl+K opens the search.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Keeps `has-topnav` on <html> up to date; the Vite plugin writes it in the
  // HTML. A class, not an inline style, so Header.module.css can set the
  // row's height to 0 on phones with @media.
  useEffect(() => {
    document.documentElement.classList.toggle('has-topnav', navigation.kind === 'topnav');
  }, [navigation.kind]);

  return (
    <div className={styles.app}>
      <ScrollRestoration />
      <header className={styles.headerArea}>
        <Header
          sidenavOpen={sidenavOpen}
          onMenuToggle={() => setSidenavOpen((o) => !o)}
          onSearchOpen={() => setSearchOpen(true)}
          showMenu={!isLanding}
        />
      </header>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <div className={styles.layout}>
        {!isLanding && (
          <aside className={`${styles.sidenavArea} ${sidenavOpen ? styles.sidenavAreaOpen : ''}`}>
            <MobileTopnavSection onNavigate={() => setSidenavOpen(false)} />
            <Sidenav onNavigate={() => setSidenavOpen(false)} />
          </aside>
        )}
        <div className={styles.contentArea}>
          {routerNav.state === 'loading' ? <Skeleton /> : <Outlet />}
        </div>
      </div>
    </div>
  );
}
