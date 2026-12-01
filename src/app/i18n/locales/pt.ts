/*
 * The Portuguese texts of Mordoc's own interface.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import type { UiStrings } from '../types.js';

export const pt: UiStrings = {
  search: {
    placeholder: 'Pesquisar...',
    modalAriaLabel: 'Pesquisar',
    inputAriaLabel: 'Pesquisar',
    modalPlaceholder: 'Pesquisar na documentação…',
    modalPlaceholderDev: 'Pesquisa indisponível no modo de desenvolvimento',
    closeAriaLabel: 'Fechar pesquisa',
    buildRequiredNotice: 'Compile seu site para ativar a pesquisa.',
    loading: 'Carregando índice de busca…',
    noResults: 'Nenhum resultado para “{query}”',
  },

  nav: {
    sideNavigationLabel: 'Navegação lateral',
    topNavigationLabel: 'Navegação superior',
    openMenu: 'Abrir menu',
    closeMenu: 'Fechar menu',
    moreLinksLabel: 'Mais links',
    selectLanguageLabel: 'Selecionar idioma',
    languageTriggerLabel: 'Idioma: {language}',
  },

  toc: {
    onThisPage: 'Nesta página',
  },

  breadcrumb: {
    ariaLabel: 'Trilha de navegação',
    home: 'Início',
  },

  heading: {
    copyLinkLabel: 'Copiar link para esta seção',
    copiedTooltip: 'Copiado',
  },

  codeBlock: {
    copyLabel: 'Copiar código',
  },

  diagram: {
    ariaLabel: 'Diagrama',
    previewAriaLabel: 'Pré-visualização do diagrama',
    closePreviewLabel: 'Fechar pré-visualização do diagrama',
    zoomOutLabel: 'Diminuir zoom',
    zoomInLabel: 'Aumentar zoom',
  },

  image: {
    previewFallbackLabel: 'Pré-visualização da imagem',
    closePreviewLabel: 'Fechar pré-visualização da imagem',
  },

  notFound: {
    title: 'Página não encontrada',
    description: 'Não existe nenhuma página em {path}.',
    goHomeButton: 'Ir para o início',
  },

  routeError: {
    title: 'Algo deu errado',
    description: 'Não foi possível carregar esta página. Tente novamente.',
    reloadButton: 'Recarregar página',
  },

  loading: {
    pageAriaLabel: 'Carregando página',
  },

  article: {
    readTime: '{count} MIN DE LEITURA',
  },
};
