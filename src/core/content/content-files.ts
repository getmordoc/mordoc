/*
 * Finds and checks the content files of a language folder, and gives the
 * pages they make.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import type { BuildProblem } from '../build-report.js';
import type { ContentPage } from '../../types/content.js';
import { isValidName, NAME_RULE, prependLanguage } from '../page-paths.js';

/** The folder in the project that holds a folder of pages for each language. */
export const CONTENT_DIR = 'content';

/**
 * Says whether a file or folder name is hidden: a name that starts with a
 * dot, such as `.obsidian`, belongs to another tool, not to the site.
 */
function isHiddenName(name: string): boolean {
  return name.startsWith('.');
}

/**
 * Finds every file in a language folder of `content`, at any depth, and
 * returns its path below that folder with forward slashes, such as
 * `guide/setup.md`. Leaves out every file that is hidden or is in a hidden
 * folder. Returns an empty list when the folder doesn't exist.
 *
 * @param langDir - Absolute path to the language folder, such as `<project>/content/en`.
 */
export async function findContentFiles(langDir: string): Promise<string[]> {
  let entries: Dirent[];
  try {
    entries = await readdir(langDir, { recursive: true, withFileTypes: true });
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') return [];
    throw new Error(`Failed to read directory ${langDir}: ${(err as Error).message}`);
  }

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(langDir, join(entry.parentPath, entry.name)).split(sep))
    .filter((names) => !names.some(isHiddenName))
    .map((names) => names.join('/'));
}

/** What `prepareContentFiles` needs to know about one language folder. */
export interface ContentFolder {
  /** The files that `findContentFiles` found in it. */
  files: string[];
  /** Absolute path to the folder, such as `<project>/content/de`. */
  langDir: string;
  /** Its language, such as `de`. */
  language: string;
  defaultLanguage: string;
  /** The files that `findContentFiles` found in the default language's folder; none for the default language itself. */
  defaultFiles?: ReadonlySet<string>;
}

/** The checked content files of one language. */
export interface PreparedContentFiles {
  /** The errors in the files' names and paths. */
  problems: BuildProblem[];
  /** The pages of the `.md` files without an error. */
  pages: ContentPage[];
}

/** One checked content file. */
interface PreparedContentFile {
  /** The errors in its name and path. */
  problems: BuildProblem[];
  /** Its page; none when it has an error or isn't a page. */
  page?: ContentPage;
}

/** Absolute path of a file or folder below the language folder. */
function absolutePath(folder: ContentFolder, path: string): string {
  return join(folder.langDir, ...path.split('/'));
}

/** A file as the messages show it, relative to the project, such as `content/en/guide.md`. */
function shownPath(language: string, file: string): string {
  return `${CONTENT_DIR}/${language}/${file}`;
}

/**
 * The page a content file makes: `Guide/Setup.md` in `pt-BR` gives
 * `/pt-br/guide/setup`, `setup/index.md` gives `/setup`, and `index.md` gives
 * `/`. The path is lowercase, also its language; the file keeps its name.
 */
function contentPage(file: string, folder: ContentFolder): ContentPage {
  const names = file.slice(0, -'.md'.length).split('/');
  if (names[names.length - 1] === 'index') names.pop();
  const path = `/${names.join('/')}`.toLowerCase();

  return {
    language: folder.language,
    routePath: prependLanguage(path, folder.language, folder.defaultLanguage),
    filePath: absolutePath(folder, file),
    shownPath: shownPath(folder.language, file),
  };
}

/**
 * Checks one content file and gives its errors and, when it has none and is
 * a page, its page. In this order:
 *
 * 1. A file whose name ends in `.md` in another letter case, such as
 *    `Guide.MD`, is an error. Other files, such as images, aren't pages.
 * 2. The name of the page and of each folder it is in must be valid.
 * 3. In a language other than the default, the file needs exactly the same
 *    file path in the default language.
 */
function prepareContentFile(file: string, folder: ContentFolder): PreparedContentFile {
  const names = file.split('/');
  const fileName = names[names.length - 1];

  // 1. Only a file that ends in `.md` in lowercase is a page.
  if (!fileName.endsWith('.md')) {
    if (!fileName.toLowerCase().endsWith('.md')) return { problems: [] };
    return {
      problems: [
        {
          file: absolutePath(folder, file),
          level: 'error',
          message: `Rename this file to '${fileName.slice(0, -'.md'.length)}.md': Mordoc only reads pages whose name ends in '.md'.`,
        },
      ],
    };
  }

  // 2. The names of the folders and of the page.
  const problems: BuildProblem[] = [];
  names[names.length - 1] = fileName.slice(0, -'.md'.length);
  names.forEach((name, i) => {
    if (isValidName(name)) return;
    const path = i < names.length - 1 ? names.slice(0, i + 1).join('/') : file;
    problems.push({
      file: absolutePath(folder, path),
      level: 'error',
      message: `The name '${name}' ${NAME_RULE}.`,
    });
  });

  // 3. A translation needs the page in the default language.
  if (folder.defaultFiles && !folder.defaultFiles.has(file)) {
    problems.push({
      file: absolutePath(folder, file),
      level: 'error',
      message: `This page has no page in the default language '${folder.defaultLanguage}': add ${shownPath(folder.defaultLanguage, file)}.`,
    });
  }

  if (problems.length > 0) return { problems };
  return { problems, page: contentPage(file, folder) };
}

/**
 * Checks each content file of one language with `prepareContentFile`. Gives
 * the errors and the pages: a file with an error doesn't become a page. Two
 * pages with the same path are found later, by `checkDuplicatePaths`, with
 * the API pages and the files in `public`.
 */
export function prepareContentFiles(folder: ContentFolder): PreparedContentFiles {
  const problems: BuildProblem[] = [];
  const pages: ContentPage[] = [];

  for (const file of folder.files) {
    const prepared = prepareContentFile(file, folder);
    // The pages in one folder each give the error for the folder's name,
    // which is listed once.
    for (const problem of prepared.problems) {
      const listed = problems.some((p) => p.file === problem.file && p.message === problem.message);
      if (!listed) problems.push(problem);
    }
    if (prepared.page) pages.push(prepared.page);
  }
  return { problems, pages };
}
