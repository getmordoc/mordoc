/*
 * The English texts of Mordoc's own interface, which every other language
 * translates, and the texts of a language Mordoc doesn't have.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { UiStrings } from '../types.js';

/** The English texts, as `UiStrings`, so a missing or misspelled key is a type error. */
export const en: UiStrings = {
  search: {
    placeholder: 'Search...',
    modalAriaLabel: 'Search',
    inputAriaLabel: 'Search',
    modalPlaceholder: 'Search docs…',
    modalPlaceholderDev: 'Search unavailable in dev mode',
    closeAriaLabel: 'Close search',
    buildRequiredNotice: 'Build your site to enable search.',
    loading: 'Loading search index…',
    noResults: 'No results for “{query}”',
  },

  nav: {
    sideNavigationLabel: 'Side navigation',
    topNavigationLabel: 'Top navigation',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    moreLinksLabel: 'More links',
    selectLanguageLabel: 'Select language',
    languageTriggerLabel: 'Language: {language}',
  },

  toc: {
    onThisPage: 'On this page',
  },

  breadcrumb: {
    ariaLabel: 'Breadcrumb',
    home: 'Home',
  },

  heading: {
    copyLinkLabel: 'Copy link to this section',
    copiedTooltip: 'Copied',
  },

  codeBlock: {
    copyLabel: 'Copy code',
  },

  diagram: {
    ariaLabel: 'Diagram',
    previewAriaLabel: 'Diagram preview',
    closePreviewLabel: 'Close diagram preview',
    zoomOutLabel: 'Zoom out',
    zoomInLabel: 'Zoom in',
  },

  image: {
    previewFallbackLabel: 'Image preview',
    closePreviewLabel: 'Close image preview',
  },

  notFound: {
    title: 'Page not found',
    description: 'No page exists at {path}.',
    goHomeButton: 'Go home',
  },

  routeError: {
    title: 'Something went wrong',
    description: 'This page failed to load. Please try again.',
    reloadButton: 'Reload page',
  },

  loading: {
    pageAriaLabel: 'Loading page',
  },

  article: {
    readTime: '{count} MIN READ',
  },
};
