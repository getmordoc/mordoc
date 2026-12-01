/*
 * Prepares the content pages of every language, with the fallback pages
 * for the pages a translation doesn't have.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { CONTENT_DIR, findContentFiles, prepareContentFiles } from './content-files.js';
import type { BuildReport } from '../build-report.js';
import { prependLanguage } from '../page-paths.js';
import type { ContentPage, ContentMap } from '../../types/content.js';

async function dirExists(dirPath: string): Promise<boolean> {
  try {
    await access(dirPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Prepares the content pages, as `prepareApiPages` does the API pages.
 *
 * - It reads content/<lang>/ of each language, the default language first,
 *   with `prepareContentFiles`: the errors go into the report, and only a
 *   file without an error becomes a page.
 * - The default language has no prefix ("/overview"); another language has
 *   one ("/de/overview"). Paths are lowercase, also the language:
 *   content/pt-BR/Guide.md gets "/pt-br/guide".
 * - A language without a folder is skipped with a warning; its pages show
 *   the default language.
 * - It throws when the default language has no folder or no index.md.
 *
 * @param languages - The languages of language.json, or null without it.
 * @param report - The run's report, for the errors in the content files.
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

  // A page of the default language that another language doesn't have gets
  // a fallback page in that language: its path, with the file of the default
  // language, so the rest of the build treats it as any page.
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
