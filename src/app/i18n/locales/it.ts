/*
 * The Italian texts of Mordoc's own interface.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { UiStrings } from '../types.js';

export const it: UiStrings = {
  search: {
    placeholder: 'Cerca...',
    modalAriaLabel: 'Cerca',
    inputAriaLabel: 'Cerca',
    modalPlaceholder: 'Cerca nella documentazione…',
    modalPlaceholderDev: 'Ricerca non disponibile in modalità sviluppo',
    closeAriaLabel: 'Chiudi ricerca',
    buildRequiredNotice: 'Compila il tuo sito per abilitare la ricerca.',
    loading: 'Caricamento indice di ricerca…',
    noResults: 'Nessun risultato per «{query}»',
  },

  nav: {
    sideNavigationLabel: 'Navigazione laterale',
    topNavigationLabel: 'Navigazione superiore',
    openMenu: 'Apri menu',
    closeMenu: 'Chiudi menu',
    moreLinksLabel: 'Altri link',
    selectLanguageLabel: 'Seleziona lingua',
    languageTriggerLabel: 'Lingua: {language}',
  },

  toc: {
    onThisPage: 'In questa pagina',
  },

  breadcrumb: {
    ariaLabel: 'Percorso di navigazione',
    home: 'Home',
  },

  heading: {
    copyLinkLabel: 'Copia il link a questa sezione',
    copiedTooltip: 'Copiato',
  },

  codeBlock: {
    copyLabel: 'Copia codice',
  },

  diagram: {
    ariaLabel: 'Diagramma',
    previewAriaLabel: 'Anteprima del diagramma',
    closePreviewLabel: 'Chiudi anteprima del diagramma',
    zoomOutLabel: 'Riduci zoom',
    zoomInLabel: 'Aumenta zoom',
  },

  image: {
    previewFallbackLabel: 'Anteprima immagine',
    closePreviewLabel: 'Chiudi anteprima immagine',
  },

  notFound: {
    title: 'Pagina non trovata',
    description: 'Non esiste alcuna pagina all’indirizzo {path}.',
    goHomeButton: 'Torna alla home',
  },

  routeError: {
    title: 'Qualcosa è andato storto',
    description: 'Impossibile caricare questa pagina. Riprova.',
    reloadButton: 'Ricarica la pagina',
  },

  loading: {
    pageAriaLabel: 'Caricamento della pagina',
  },

  article: {
    readTime: '{count} MIN DI LETTURA',
  },
};
