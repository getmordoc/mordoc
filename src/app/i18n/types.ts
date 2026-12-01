/*
 * The type of the texts of Mordoc's own interface, which every language has.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

/**
 * The texts of Mordoc's own interface, which a site doesn't write. Each
 * language in locales/ has every key, or TypeScript reports it. A site can't
 * change them. A placeholder is `{name}` (see format.ts), without plural
 * rules, also for the one text with a number, `article.readTime`. The
 * English text of each key is in locales/en.ts.
 */
export interface UiStrings {
  search: {
    /** SearchBar button placeholder. */
    placeholder: string;
    /** SearchModal dialog aria-label. */
    modalAriaLabel: string;
    /** SearchModal input aria-label. */
    inputAriaLabel: string;
    /** SearchModal input placeholder (production). */
    modalPlaceholder: string;
    /** SearchModal input placeholder (dev mode, index not built). */
    modalPlaceholderDev: string;
    /** SearchModal close button aria-label. */
    closeAriaLabel: string;
    /** SearchModal dev-mode notice. */
    buildRequiredNotice: string;
    /** SearchModal status while the Pagefind index loads. */
    loading: string;
    /** SearchModal empty-results status. `{query}` is substituted. */
    noResults: string;
  };

  nav: {
    /** Sidenav <nav> aria-label. */
    sideNavigationLabel: string;
    /** Topnav <nav> aria-label. */
    topNavigationLabel: string;
    /** Header hamburger button aria-label when the sidenav is closed. */
    openMenu: string;
    /** Header hamburger button aria-label when the sidenav is open. */
    closeMenu: string;
    /** HeaderLinks mobile overflow ("...") button aria-label. */
    moreLinksLabel: string;
    /** LanguagePicker dropdown aria-label. */
    selectLanguageLabel: string;
    /** LanguagePicker trigger button aria-label. `{language}` is substituted with the current language's autonym. */
    languageTriggerLabel: string;
  };

  toc: {
    /** Table-of-contents <nav> aria-label. */
    onThisPage: string;
  };

  breadcrumb: {
    /** Breadcrumb <nav> aria-label. */
    ariaLabel: string;
    /** Synthetic root breadcrumb entry, prepended ahead of user-configured labels. */
    home: string;
  };

  heading: {
    /** Heading anchor-link icon aria-label. */
    copyLinkLabel: string;
    /** Tooltip shown briefly after copying a heading link. */
    copiedTooltip: string;
  };

  codeBlock: {
    /** Copy-code button aria-label. */
    copyLabel: string;
  };

  diagram: {
    /** The diagram's aria-label, its name for screen readers. */
    ariaLabel: string;
    /** Lightbox dialog aria-label. */
    previewAriaLabel: string;
    /** Lightbox close button aria-label. */
    closePreviewLabel: string;
    /** Zoom-out button aria-label. */
    zoomOutLabel: string;
    /** Zoom-in button aria-label. */
    zoomInLabel: string;
  };

  image: {
    /** Lightbox dialog aria-label fallback when the image has no alt text. */
    previewFallbackLabel: string;
    /** Lightbox close button aria-label. */
    closePreviewLabel: string;
  };

  notFound: {
    /** 404 page heading. */
    title: string;
    /** 404 page body text. `{path}` is substituted. */
    description: string;
    /** 404 page button label. */
    goHomeButton: string;
  };

  routeError: {
    /** Generic page-load error heading. */
    title: string;
    /** Generic page-load error body text. */
    description: string;
    /** Page-load error button label (reloads the page). */
    reloadButton: string;
  };

  loading: {
    /** Skeleton page aria-label shown during SPA navigations. */
    pageAriaLabel: string;
  };

  article: {
    /** Article header meta line. `{count}` is substituted. */
    readTime: string;
  };
}
