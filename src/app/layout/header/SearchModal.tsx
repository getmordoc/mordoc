/*
 * The search window, with the results of Pagefind.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useUiStrings } from '../../i18n/useUiStrings.js';
import { formatUiString } from '../../i18n/format.js';
import { useModalDialog } from '../../use-modal-dialog.js';
import { samePath } from '../../path-utils.js';
import { useBreadcrumbFor } from '../breadcrumb/useBreadcrumb.js';
import styles from './SearchModal.module.css';

/**
 * The URL without the slash at the end that Pagefind gives (`/foo/`), so it
 * matches the paths of the navigation (`/foo`). A `#fragment` stays: it takes
 * the reader to the section that matched.
 */
function normalizePath(url: string): string {
  const hashIndex = url.indexOf('#');
  const path = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex);
  const normalizedPath = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
  return normalizedPath + hash;
}

/**
 * Pagefind's default weight of a match in an `<h1>`. Each match has its own
 * weight, which never adds up with others, and the page title is the only
 * `<h1>` without an `id`: a match with this weight in the top of the page,
 * the sub-result without an `anchor`, is a match in the title.
 */
const TITLE_WEIGHT = 7;

/**
 * The part of a page that a result links to and shows. Only a sub-result
 * with an `anchor` starts at a heading, such as a section or, through
 * FieldTree.tsx, an API field; the one without is the top of the page, with
 * the title and the text before the first heading.
 *
 * The top of the page when Pagefind found a match in the title, so the
 * reader lands where the title is, even when a section matches too.
 * Otherwise the section Pagefind scored highest (the sum of its
 * `balanced_score`s), and the top of the page when no section matched.
 * Undefined when Pagefind gives no sub-results.
 */
function pickSubResult(subResults: PagefindSubResult[] | undefined): PagefindSubResult | undefined {
  const all = subResults ?? [];
  const top = all.find((sr) => !sr.anchor);
  if (top?.weighted_locations?.some((loc) => loc.weight === TITLE_WEIGHT)) return top;

  const anchored = all.filter((sr) => sr.anchor);
  if (anchored.length === 0) return top;
  const score = (sr: PagefindSubResult) =>
    (sr.weighted_locations ?? []).reduce((sum, loc) => sum + loc.balanced_score, 0);
  return anchored.reduce((best, sr) => (score(sr) > score(best) ? sr : best));
}

/** One Pagefind for every opening, replaced when the language changes. */
let pf: PagefindAPI | null = null;
let pfLoadPromise: Promise<void> | null = null;
let currentIndexPath: string | null = null;

/**
 * Loads the Pagefind index at `indexPath`, from App.tsx at the start and on
 * every change of language. It destroys the old one, so a search waits for
 * the new one, which loads in the background. When the language changes
 * again first, the old load sees that in `currentIndexPath` and stops.
 */
export function switchPagefind(indexPath: string): void {
  if (indexPath === currentIndexPath) return;

  pf?.destroy?.();
  pf = null;
  pfLoadPromise = null;
  currentIndexPath = indexPath;

  pfLoadPromise = import(/* @vite-ignore */ indexPath)
    .then(async (mod) => {
      if (currentIndexPath !== indexPath) return; // superseded by a later switch
      pf = mod as PagefindAPI;
      await mod.init?.();
    })
    .catch(() => {
      if (currentIndexPath === indexPath) {
        pf = null;
        pfLoadPromise = null;
        currentIndexPath = null;
      }
    });
}

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

interface SearchResult {
  id: string;
  url: string;
  title: string;
  /**
   * The heading of the section that matched, such as "Rate limits" or an API
   * field's name, as a second line under `title`. Undefined without one.
   */
  sectionTitle: string | undefined;
  excerpt: string;
}

/**
 * The search window. The dev server has no index, which only `mordoc build`
 * makes, so it shows the field disabled with a notice. The built site
 * searches on each keystroke, after a short pause, and waits for the index
 * when it is still loading. ↑ and ↓ move between results, Enter opens one,
 * Escape closes. The excerpts are set as HTML for Pagefind's `<mark>`, which
 * is safe: they come from the site's own pages.
 */
export function SearchModal({ open, onClose }: SearchModalProps) {
  if (!open) return null;
  return <SearchDialog onClose={onClose} />;
}

/**
 * The search window, a modal <dialog> (see use-modal-dialog.ts): the browser
 * keeps the keyboard inside it and closes it on Escape, also in dev mode, where
 * the input is disabled. It mounts anew on each opening, so it starts empty.
 *
 * The input is a combobox for the results: focus stays in the input, and
 * `aria-activedescendant` tells screen readers which result is selected.
 */
function SearchDialog({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const t = useUiStrings();
  const dialogRef = useModalDialog(onClose);
  const breadcrumbFor = useBreadcrumbFor();
  const listId = useId();
  const optionId = (index: number) => `${listId}-${index}`;

  /**
   * The labels of the side navigation that lead to a result's page, between
   * "Home" and the page itself; "Home" alone for the home page of a
   * language; none for any other page outside the side navigation. Worked
   * out when the result is drawn, so the search needs no navigation.
   */
  function navPath(url: string): string[] {
    const pathname = normalizePath(url).split('#')[0];
    const { entries, inNavigation } = breadcrumbFor(pathname);
    if (inNavigation) return entries.slice(1, -1).map((e) => e.label);
    const home = entries[0];
    return home.path !== undefined && samePath(pathname, home.path) ? [home.label] : [];
  }

  const isDev = import.meta.env.DEV;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Searches 180 ms after the last keystroke.
  useEffect(() => {
    if (!query.trim() || isDev) {
      setResults([]);
      return;
    }

    const timerId = setTimeout(async () => {
      if (!pf) {
        if (pfLoadPromise) {
          setIsLoading(true);
          await pfLoadPromise;
          setIsLoading(false);
        }
        if (!pf) return;
      }

      const capturedQuery = query;
      try {
        const { results: raw } = await pf.search(capturedQuery);
        const resolved = await Promise.all(
          raw.slice(0, 8).map(async (r) => {
            const data = await r.data();
            const part = pickSubResult(data.sub_results);
            // A section has its own link and name; the top of the page links
            // to the page, without a section line.
            const section = part?.anchor ? part : undefined;
            return {
              id: r.id,
              // The page title stays first, because a section's name alone
              // doesn't say which page it is on; only the link and excerpt
              // are the section's.
              url: section?.url ?? data.url,
              title: data.meta?.title ?? data.url,
              sectionTitle: section?.title,
              excerpt: part?.excerpt ?? data.excerpt,
            };
          }),
        );
        setResults(resolved);
        setSelectedIndex(0);
      } catch {
        setResults([]);
      }
    }, 180);

    return () => clearTimeout(timerId);
  }, [query, isDev]);

  function openResult(result: SearchResult) {
    onClose();
    navigate(normalizePath(result.url));
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    // Keys that confirm characters in an input method (Japanese, Chinese,
    // Korean) belong to that input method, not to the result list.
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      // Opening the result closes the dialog and returns focus to the header's
      // search button; the browser would then press that button with this Enter
      // and open the search again.
      e.preventDefault();
      openResult(results[selectedIndex]);
    }
  }

  return (
    <dialog ref={dialogRef} className={styles.overlay} aria-label={t.search.modalAriaLabel}>
      <div className={styles.modal}>
        <div className={styles.inputRow}>
          <svg
            className={styles.searchIcon}
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            className={styles.input}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={results.length > 0 ? optionId(selectedIndex) : undefined}
            placeholder={isDev ? t.search.modalPlaceholderDev : t.search.modalPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isDev}
            aria-label={t.search.inputAriaLabel}
          />
          <button
            className={styles.closeBtn}
            onClick={onClose}
            aria-label={t.search.closeAriaLabel}
            type="button"
          >
            <kbd>esc</kbd>
          </button>
        </div>

        {isDev && <div className={styles.notice}>{t.search.buildRequiredNotice}</div>}

        {!isDev && isLoading && <div className={styles.status}>{t.search.loading}</div>}

        {!isDev && !isLoading && query.trim() && results.length === 0 && (
          <div className={styles.status}>{formatUiString(t.search.noResults, { query })}</div>
        )}

        <div id={listId} className={styles.results} role="listbox" hidden={results.length === 0}>
          {results.map((result, i) => {
            const path = navPath(result.url);
            return (
              <a
                key={result.id}
                id={optionId(i)}
                href={normalizePath(result.url)}
                role="option"
                aria-selected={i === selectedIndex}
                tabIndex={-1}
                className={`${styles.result}${i === selectedIndex ? ` ${styles.resultSelected}` : ''}`}
                onClick={(e) => {
                  // A modified click opens the page in a new tab or window, as links do.
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  openResult(result);
                }}
                onMouseEnter={() => setSelectedIndex(i)}
              >
                <span className={styles.resultTitle}>{result.title}</span>
                {path.length > 0 && <span className={styles.resultPath}>{path.join(' › ')}</span>}
                {result.sectionTitle && (
                  <span className={styles.resultSection}>{result.sectionTitle}</span>
                )}
                {/* Pagefind's <mark> around the found words; safe as HTML. */}
                <span
                  className={styles.resultExcerpt}
                  dangerouslySetInnerHTML={{ __html: result.excerpt }}
                />
              </a>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
