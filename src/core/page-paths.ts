/*
 * The rules for page paths, in one place, so content pages and API pages
 * follow the same ones: which names may be part of a path, how a path looks
 * in a language, and that no path is claimed twice.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { BuildReport } from './build-report.js';
import type { ApiPage } from '../types/api.js';
import type { ContentPage } from '../types/content.js';

/** The names of pages and folders, and the id and the parts of the route prefix of an API. */
const VALID_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/**
 * An `operationId`: the characters of a name, and also `.`, because some
 * APIs use ids such as `payments.create`, and the API team owns them.
 */
const VALID_OPERATION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** `VALID_NAME` as a sentence, for an error message: "The name 'x' may only use …". */
export const NAME_RULE =
  'may only use the letters a-z and A-Z, the digits 0-9, hyphens and underscores, and must start with a letter or a digit';

/** `VALID_OPERATION_ID` as a sentence, for an error message. */
export const OPERATION_ID_RULE =
  'may only use the letters a-z and A-Z, the digits 0-9, hyphens, underscores and dots, and must start with a letter or a digit';

/**
 * Says whether a name may be a part of a path: the name of a page, without
 * `.md`, or of a folder, and the id and each part of the route prefix of an
 * API.
 */
export function isValidName(name: string): boolean {
  return VALID_NAME.test(name);
}

/**
 * Says whether an `operationId` may make the path of a page and the name of
 * an enrichment file. Anything else, such as `支払い作成` or `größe`, would
 * lose characters in the path, or leave nothing of it.
 */
export function isValidOperationId(operationId: string): boolean {
  return VALID_OPERATION_ID.test(operationId);
}

/**
 * Puts the language, in lowercase, in front of the path of a page, except in
 * the default language, whose paths have none. `/guide` in `pt-BR` gives
 * `/pt-br/guide`, and the home page `/` in `de` gives `/de`.
 */
export function prependLanguage(path: string, language: string, defaultLanguage: string): string {
  if (language === defaultLanguage) return path;
  const prefix = `/${language.toLowerCase()}`;
  return path === '/' ? prefix : `${prefix}${path}`;
}

/** A path that two or more pages or files claim. */
export interface DuplicatePath {
  /** The path in lowercase, such as `/guide`. */
  path: string;
  /** Everything that claims it, as the author sees it, sorted. */
  claimedBy: string[];
}

/** One thing that claims a path. */
interface PathClaim {
  /** The path in lowercase. */
  path: string;
  /** The thing as the author sees it, such as `content/en/guide.md`. */
  name: string;
  /**
   * True for a page in another language that copies its page in the default
   * language: a content page that shows the default-language page, or an API
   * page in another language.
   */
  isCopy: boolean;
}

/** The name of an API page as the author sees it, such as `api/specs/shop.yaml operation createPayment`. */
function apiPageName(page: ApiPage): string {
  return `${page.specPath} operation ${page.operationId}`;
}

/**
 * The operation an API page shows, the same in every language. The API id
 * is part of it, because two APIs may use the same spec file.
 */
function apiOperation(page: ApiPage): string {
  return `${page.apiId}/${page.operationId}`;
}

/**
 * The paths a file in `public` claims, in lowercase: its own path, and for a
 * file named `index.html` also the path of its folder, where a host serves
 * it too. `/Guide/INDEX.html` claims `/guide/index.html` and `/guide`;
 * `/index.html` claims `/index.html` and `/`.
 */
function publicFilePaths(file: string): string[] {
  const path = file.toLowerCase();
  if (!path.endsWith('/index.html')) return [path];
  const folder = path.slice(0, -'/index.html'.length);
  return [path, folder === '' ? '/' : folder];
}

/** Everything that claims a path: the content pages, the API pages and the files in `public`. */
function pathClaims(
  contentPages: readonly ContentPage[],
  apiPages: readonly ApiPage[],
  publicFiles: readonly string[],
): PathClaim[] {
  return [
    ...contentPages.map((page) => ({
      path: page.routePath.toLowerCase(),
      name: page.shownPath,
      isCopy: page.isFallback === true,
    })),
    ...apiPages.map((page) => ({
      path: page.routePath.toLowerCase(),
      name: apiPageName(page),
      isCopy: page.isFallback,
    })),
    ...publicFiles.flatMap((file) =>
      publicFilePaths(file).map((path) => ({ path, name: `public${file}`, isCopy: false })),
    ),
  ];
}

/**
 * Gives each path that two or more content pages, API pages or files in
 * `public` claim, with letter case ignored, sorted by path.
 *
 * A path that only copies in other languages claim is left out: every page
 * in another language has a page at the same path in the default language,
 * so the same duplicate is already given there, once.
 */
export function findDuplicatePaths(
  contentPages: readonly ContentPage[],
  apiPages: readonly ApiPage[],
  publicFiles: readonly string[],
): DuplicatePath[] {
  const claimsByPath = new Map<string, PathClaim[]>();
  for (const claim of pathClaims(contentPages, apiPages, publicFiles)) {
    claimsByPath.set(claim.path, [...(claimsByPath.get(claim.path) ?? []), claim]);
  }

  const duplicates: DuplicatePath[] = [];
  for (const [path, claims] of claimsByPath) {
    if (claims.length < 2 || claims.every((claim) => claim.isCopy)) continue;
    const claimedBy = [...new Set(claims.map((claim) => claim.name))].sort();
    duplicates.push({ path, claimedBy });
  }
  return duplicates.sort((a, b) => a.path.localeCompare(b.path));
}

/** The content pages and API pages that are built. */
export interface CheckedPages {
  contentPages: ContentPage[];
  apiPages: ApiPage[];
}

/**
 * Adds an error for each duplicate path to the report, and gives the content
 * pages and API pages without the ones that claim a duplicate path, and
 * without the copies in other languages of a page that is left out. A file
 * in `public` is copied as it is, so it is never left out.
 */
export function checkDuplicatePaths(
  contentPages: readonly ContentPage[],
  apiPages: readonly ApiPage[],
  publicFiles: readonly string[],
  report: BuildReport,
): CheckedPages {
  const duplicates = findDuplicatePaths(contentPages, apiPages, publicFiles);
  for (const { path, claimedBy } of duplicates) {
    report.add({
      level: 'error',
      message: `These get the same path '${path}' when letter case is ignored: ${claimedBy.join(', ')}.`,
    });
  }

  const duplicatePaths = new Set(duplicates.map((duplicate) => duplicate.path));
  const isDuplicate = (routePath: string) => duplicatePaths.has(routePath.toLowerCase());

  // A copy shows the same file, or the same operation, as its page in the
  // default language, so that is what tells which copies go with a page.
  const leftOutFiles = new Set(
    contentPages
      .filter((page) => !page.isFallback && isDuplicate(page.routePath))
      .map((page) => page.filePath),
  );
  const leftOutOperations = new Set(
    apiPages.filter((page) => !page.isFallback && isDuplicate(page.routePath)).map(apiOperation),
  );

  return {
    contentPages: contentPages.filter(
      (page) =>
        !isDuplicate(page.routePath) && !(page.isFallback && leftOutFiles.has(page.filePath)),
    ),
    apiPages: apiPages.filter(
      (page) =>
        !isDuplicate(page.routePath) &&
        !(page.isFallback && leftOutOperations.has(apiOperation(page))),
    ),
  };
}
