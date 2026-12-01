/*
 * The footer of every page: the lines of footer.yaml, or Mordoc's own line.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { Link, useLocation } from 'react-router';
import { useMordocData } from '../../data-context.js';
import { detectCurrentLang, resolveLabel } from '../../lang-utils.js';
import type { FooterConfig } from '../../../types/navigation.js';
import styles from './Footer.module.css';

/**
 * The footer of a site without footer.yaml: one line in the `end` column,
 * without a copyright, which only the site owner can claim.
 */
const DEFAULT_FOOTER: FooterConfig = {
  end: ['Powered by [Mordoc](https://mordoc.dev)'],
};

/** The columns, from start to end. */
const ZONES = ['start', 'center', 'end'] as const;

/** A part of a footer line: text, or a link with `path`. */
interface FooterRun {
  text: string;
  path?: string;
}

const INLINE_LINK_RE = /\[([^\]]+)\]\(([^)]+)\)/g;

/**
 * Splits a footer line at its `[text](url)` links: "Powered by
 * [Mordoc](https://mordoc.dev)" gives the text "Powered by " and the link
 * "Mordoc". Brackets can't be nested.
 */
function parseFooterLine(line: string): FooterRun[] {
  const runs: FooterRun[] = [];
  let lastIndex = 0;
  for (const match of line.matchAll(INLINE_LINK_RE)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      runs.push({ text: line.slice(lastIndex, index) });
    }
    runs.push({ text: match[1], path: match[2] });
    lastIndex = index + match[0].length;
  }
  if (lastIndex < line.length) {
    runs.push({ text: line.slice(lastIndex) });
  }
  return runs;
}

function isExternal(path: string) {
  return path.startsWith('http://') || path.startsWith('https://') || path.startsWith('//');
}

/** One part: a link with `path`, or else text. */
function FooterRunView({ run }: { run: FooterRun }) {
  if (!run.path) return <>{run.text}</>;

  if (isExternal(run.path)) {
    return (
      <a href={run.path} className={styles.link} target="_blank" rel="noopener noreferrer">
        {run.text}
      </a>
    );
  }

  return (
    <Link to={run.path} className={styles.link}>
      {run.text}
    </Link>
  );
}

/** One column of translated lines; nothing when empty, so it takes no space. */
function FooterColumn({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;

  return (
    <div className={styles.column}>
      {lines.map((line, index) => (
        <div key={index} className={styles.line}>
          {parseFooterLine(line).map((run, runIndex) => (
            <FooterRunView key={runIndex} run={run} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * The footer: the columns of footer.yaml, or {@link DEFAULT_FOOTER} without
 * it, and nothing when every column is empty. Each line is translated like a
 * navigation label, with the whole line as its key, before its links are
 * split out.
 */
export function Footer() {
  const { site, language, translations, footer } = useMordocData();
  const location = useLocation();
  const currentLang = detectCurrentLang(location.pathname, language, site.defaultLanguage);
  const config = footer ?? DEFAULT_FOOTER;

  const resolveLine = (line: string) =>
    resolveLabel(line, currentLang, site.defaultLanguage, translations);

  const columns = ZONES.map((zone) => (config[zone] ?? []).map(resolveLine));

  if (columns.every((lines) => lines.length === 0)) return null;

  return (
    <footer className={styles.footer} data-pagefind-ignore>
      <div className={styles.columns}>
        {ZONES.map((zone, i) => (
          <FooterColumn key={zone} lines={columns[i]} />
        ))}
      </div>
    </footer>
  );
}
