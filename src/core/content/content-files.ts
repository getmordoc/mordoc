import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import type { BuildProblem } from '../build-report.js';

/** The folder in the project that holds a folder of pages for each language. */
export const CONTENT_DIR = 'content';

/** A name of a page, without `.md`, or of a folder that Mordoc accepts. */
const VALID_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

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
  /** The files that become pages: the `.md` files without an error. */
  files: string[];
}

/** One checked content file. */
interface PreparedContentFile {
  /** The errors in its name and path. */
  problems: BuildProblem[];
  /** The path of its page in lowercase; none when it doesn't become a page. */
  path?: string;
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
 * Gives the path of the page a file makes, in lowercase, such as
 * `/guide/setup` for `Guide/Setup.md`, `/setup` for `setup/index.md` and `/`
 * for `index.md`. Two files with the same lowercase path are duplicates.
 */
function lowercasePath(file: string): string {
  const names = file.slice(0, -'.md'.length).split('/');
  if (names[names.length - 1] === 'index') names.pop();
  return `/${names.join('/')}`.toLowerCase();
}

/**
 * Checks one content file and gives its errors and, when it has none and is
 * a page, the path of its page in lowercase. In this order:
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
    if (VALID_NAME.test(name)) return;
    const path = i < names.length - 1 ? names.slice(0, i + 1).join('/') : file;
    problems.push({
      file: absolutePath(folder, path),
      level: 'error',
      message: `The name '${name}' may only use the letters a-z and A-Z, the digits 0-9, hyphens and underscores, and must start with a letter or a digit.`,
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
  return { problems, path: lowercasePath(file) };
}

/**
 * Checks that each lowercase path has one file: files with the same path are
 * an error that names all of them, and none of them becomes a page. Gives the
 * errors and the files that become pages.
 *
 * @param filesByPath - The files of one language, by the lowercase path of their page.
 * @param language - Their language, such as `en`.
 */
function validateUniquePaths(
  filesByPath: ReadonlyMap<string, string[]>,
  language: string,
): PreparedContentFiles {
  const problems: BuildProblem[] = [];
  const files: string[] = [];
  for (const [path, samePath] of filesByPath) {
    if (samePath.length === 1) {
      files.push(...samePath);
      continue;
    }
    const list = [...samePath]
      .sort()
      .map((file) => shownPath(language, file))
      .join(', ');
    problems.push({
      level: 'error',
      message: `These pages get the same path '${path}' when letter case is ignored: ${list}.`,
    });
  }
  return { problems, files };
}

/**
 * Checks each content file of one language with `prepareContentFile`, and
 * then that no two files have the same lowercase path, with
 * `validateUniquePaths`. Gives the errors and the files that become pages: a
 * file with an error doesn't become a page.
 */
export function prepareContentFiles(folder: ContentFolder): PreparedContentFiles {
  const problems: BuildProblem[] = [];
  const filesByPath = new Map<string, string[]>();

  for (const file of folder.files) {
    const prepared = prepareContentFile(file, folder);
    // The pages in one folder each give the error for the folder's name,
    // which is listed once.
    for (const problem of prepared.problems) {
      const listed = problems.some((p) => p.file === problem.file && p.message === problem.message);
      if (!listed) problems.push(problem);
    }
    if (prepared.path) {
      filesByPath.set(prepared.path, [...(filesByPath.get(prepared.path) ?? []), file]);
    }
  }

  const unique = validateUniquePaths(filesByPath, folder.language);
  return { problems: [...problems, ...unique.problems], files: unique.files };
}
