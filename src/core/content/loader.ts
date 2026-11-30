import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { CONTENT_DIR, findContentFiles, prepareContentFiles } from './content-files.js';
import type { BuildReport } from '../build-report.js';
import { prependLanguage } from '../page-paths.js';
import type { ContentPage, ContentMap } from '../../types/content.js';

/**
 * Checks whether a directory exists on disk.
 */
async function dirExists(dirPath: string): Promise<boolean> {
  try {
    await access(dirPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Prepares the content pages: discovers all markdown content files and
 * gives each page its path, the counterpart of `prepareApiPages`.
 *
 * - Scans content/<lang>/ for each language, the default language first, and
 *   prepares its files with `prepareContentFiles`: their errors go into the
 *   report, and only a file without an error becomes a page.
 * - Default language routes have no prefix ("/overview"); other languages are prefixed ("/de/overview").
 * - Routes are lowercase, also the language: content/pt-BR/Guide.md gets "/pt-br/guide".
 * - If a declared language has no content directory, it is skipped with a warning (falls back to default at runtime).
 * - Errors if the default language has no content directory or no index.md.
 *
 * @param projectRoot - Absolute path to the project's root directory.
 * @param defaultLanguage - The defaultLanguage value from site.json.
 * @param languages - Array of declared languages from language.json, or null for single-language projects.
 * @param report - The run's report, for the errors in the content files.
 * @returns The content pages, also the fallback pages, and the active languages.
 */
export async function prepareContentPages(
  projectRoot: string,
  defaultLanguage: string,
  languages: string[] | null,
  report: BuildReport,
): Promise<ContentMap> {
  const contentRoot = join(projectRoot, CONTENT_DIR);
  // The default language first: a translation is checked against its files.
  const declared = languages ?? [defaultLanguage];
  const langCodes = [
    ...declared.filter((lang) => lang === defaultLanguage),
    ...declared.filter((lang) => lang !== defaultLanguage),
  ];

  const allPages: ContentPage[] = [];
  const activeLanguages: string[] = [];
  let defaultFiles: Set<string> | undefined;

  for (const lang of langCodes) {
    const langDir = join(contentRoot, lang);

    if (!(await dirExists(langDir))) {
      if (lang === defaultLanguage) {
        throw new Error(
          `Content directory not found: ${langDir}\n` +
            `Every Mordoc project requires a content/${defaultLanguage}/ directory.`,
        );
      }
      console.warn(
        `⚠ No content directory for language "${lang}" — ` +
          `content will fall back to "${defaultLanguage}" at runtime.`,
      );
      continue;
    }

    const contentFiles = await findContentFiles(langDir);
    if (lang === defaultLanguage) defaultFiles = new Set(contentFiles);

    const prepared = prepareContentFiles({
      files: contentFiles,
      langDir,
      language: lang,
      defaultLanguage,
      defaultFiles: lang === defaultLanguage ? undefined : defaultFiles,
    });
    for (const problem of prepared.problems) report.add(problem);

    // These checks look at the found files, so that a file with an error
    // doesn't hide its error behind them.
    if (!contentFiles.some((file) => file.endsWith('.md'))) {
      if (lang === defaultLanguage) {
        throw new Error(
          `No markdown files found in ${langDir}.\n` +
            `The default language content directory must contain at least an index.md file.`,
        );
      }
      console.warn(
        `⚠ No markdown files in content/${lang}/ — ` +
          `content will fall back to "${defaultLanguage}" at runtime.`,
      );
      continue;
    }

    if (lang === defaultLanguage && !contentFiles.includes('index.md')) {
      throw new Error(
        `Missing content/${defaultLanguage}/index.md.\n` +
          `The default language must have a root index.md — it serves as the landing page.`,
      );
    }

    allPages.push(...prepared.pages);
    activeLanguages.push(lang);
  }

  // For multi-language projects, inject synthetic fallback pages for every
  // default-language route that has no counterpart in an active non-default
  // language. The synthetic entry carries the non-default language route path
  // but points at the default-language file so the full pipeline (parse →
  // transform → virtual module → SSG) treats it as a real page.
  if (languages !== null) {
    const defaultPages = allPages.filter((page) => page.language === defaultLanguage);

    for (const lang of activeLanguages) {
      if (lang === defaultLanguage) continue;

      const existingRoutePaths = new Set(
        allPages.filter((page) => page.language === lang).map((page) => page.routePath),
      );

      for (const defaultPage of defaultPages) {
        const langRoutePath = prependLanguage(defaultPage.routePath, lang, defaultLanguage);

        if (!existingRoutePaths.has(langRoutePath)) {
          allPages.push({
            language: lang,
            routePath: langRoutePath,
            filePath: defaultPage.filePath,
            shownPath: defaultPage.shownPath,
            isFallback: true,
          });
        }
      }
    }
  }

  allPages.sort((a, b) => a.routePath.localeCompare(b.routePath));

  return { entries: allPages, languages: activeLanguages };
}
