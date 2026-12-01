/*
 * The types of the virtual modules of Mordoc's Vite plugin.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

// The plugin makes these modules when they are imported; they match
// EAGER_VIRTUAL_IDS in src/cli/vite/plugin.ts. The types use `import()`
// instead of `import type`: TypeScript allows no relative import inside
// `declare module`, and a top-level import would make this file a module,
// whose declarations only count where it is imported.

declare module 'virtual:mordoc/site' {
  const value: import('../types/site.js').SiteConfig;
  export default value;
}

declare module 'virtual:mordoc/language' {
  const value: import('../types/language.js').LanguageConfig | null;
  export default value;
}

declare module 'virtual:mordoc/navigation' {
  const value: import('../types/pipeline.js').NavigationConfig;
  export default value;
}

declare module 'virtual:mordoc/assets' {
  const value: import('../types/assets.js').ResolvedAssets;
  export default value;
}

declare module 'virtual:mordoc/pages-index' {
  const value: import('../types/content.js').PageMeta[];
  export default value;
}

declare module 'virtual:mordoc/page-loaders' {
  // A function for each page path that imports its page module; each is a
  // fixed `import()`, so Vite can split the pages.
  const value: Record<string, () => Promise<{ default: import('../types/content.js').PageData }>>;
  export default value;
}

declare module 'virtual:mordoc/translations' {
  // By language code, such as "de", the translation of each label of the
  // default language. Empty for a site with one language.
  const value: Record<string, Record<string, string>>;
  export default value;
}

declare module 'virtual:mordoc/header-links' {
  const value: import('../types/navigation.js').HeaderLink[];
  export default value;
}

declare module 'virtual:mordoc/footer' {
  // Null without config/navigation/footer.yaml: the site shows Mordoc's own footer.
  const value: import('../types/navigation.js').FooterConfig | null;
  export default value;
}

// The site's config/styles/theme.css, when it has one.
declare module 'virtual:mordoc/theme' {}

// The style file of a component, config/styles/<name>.css, when the site
// has one; one declaration for all, which export nothing.
declare module 'virtual:mordoc/theme/*' {}

// The module of a page, `virtual:mordoc/page/<routePath>`. TypeScript takes
// any path; the plugin throws for an unknown one, but only `page-loaders`
// imports them, with known paths.
declare module 'virtual:mordoc/page/*' {
  const value: import('../types/content.js').PageData;
  export default value;
}
