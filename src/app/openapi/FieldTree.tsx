/*
 * The fields of an API page, with their types, rules and descriptions, which
 * open and close.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import React from 'react';
import Markdoc from '@markdoc/markdoc';
import type { RenderableTreeNode } from '@markdoc/markdoc';
import { contentComponents } from '../components/component-map.js';
import type { Badge, FieldView } from '../../types/api.js';
import styles from './FieldTree.module.css';

interface FieldTreeProps {
  fields: FieldView[];
  /**
   * The start of the anchor ids: empty for a request, so a link reads
   * `#billing_address.country`, and the status for a response, which often
   * has the same fields as the request.
   */
  anchorPrefix: string;
  expanded: Set<string>;
  onToggle: (path: string) => void;
  depth?: number;
}

/**
 * A list of fields, with their fields inside them. The name, type, rules and
 * values come from the spec as plain data; a `description` or `note` is
 * rendered with the components of a page, so a `{% callout %}` in it works.
 */
export function FieldTree({ fields, anchorPrefix, expanded, onToggle, depth = 0 }: FieldTreeProps) {
  if (fields.length === 0) return null;
  return (
    <ul className={styles.list} data-depth={depth}>
      {fields.map((field) => (
        <li key={field.path} className={styles.item}>
          <Field
            field={field}
            anchorPrefix={anchorPrefix}
            expanded={expanded}
            onToggle={onToggle}
            depth={depth}
          />
        </li>
      ))}
    </ul>
  );
}

function renderTree(tree: RenderableTreeNode | null): React.ReactNode {
  if (!tree) return null;
  return Markdoc.renderers.react(tree, React, { components: contentComponents });
}

/**
 * A space without width (font-size: 0), so Pagefind and screen readers see
 * the words of a row apart, without changing its `gap`; see `.type` in
 * `Field`.
 */
function Sep() {
  return <span className={styles.sep}> </span>;
}

/** A badge: `conditional` in its own capitals style, any other text as inline code. */
function BadgeChip({ badge }: { badge: Badge }) {
  // The same as CONDITIONAL_BADGE in src/core/openapi/badges.ts: src/app
  // imports no code from src/core.
  if (badge === 'conditional') {
    return (
      <span className={`${styles.badge} ${styles.badge_conditional}`}>
        <Sep />
        {badge}
      </span>
    );
  }
  return (
    <span>
      <Sep />
      <code className={styles.badgeCode}>{badge}</code>
    </span>
  );
}

/** The link icon that copies a field's URL, the same as the one of Heading.tsx. */
function LinkIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

/** The plus and minus of the button that opens and closes a field. */
function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
    </svg>
  );
}

interface FieldProps {
  field: FieldView;
  anchorPrefix: string;
  expanded: Set<string>;
  onToggle: (path: string) => void;
  depth: number;
}

/** The label of the open button, such as "1 property", "4 properties" or "2 options". */
function childCountLabel(field: FieldView, hasVariants: boolean): string {
  if (hasVariants) {
    const count = field.variants?.length ?? 0;
    return `${count} option${count === 1 ? '' : 's'}`;
  }
  const count = field.children.length;
  return `${count} propert${count === 1 ? 'y' : 'ies'}`;
}

function Field({ field, anchorPrefix, expanded, onToggle, depth }: FieldProps) {
  const anchorId = `${anchorPrefix}${field.path}`;
  const hasVariants = (field.variants?.length ?? 0) > 0;
  const hasChildren = field.children.length > 0 || hasVariants;
  // `isOpen` is about this field's own fields, which start closed until a
  // click or a link to one of them opens them.
  const isOpen = expanded.has(anchorId);
  const [linkCopied, setLinkCopied] = React.useState(false);

  /** Like Heading.tsx: scrolls, puts the field in the URL, and copies it. */
  function handleCopyLink(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.pushState(null, '', `#${anchorId}`);
    const url = `${window.location.origin}${window.location.pathname}#${anchorId}`;
    navigator.clipboard.writeText(url).then(() => {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    });
  }

  return (
    <div className={styles.field}>
      {/* A heading with the anchor id, because Pagefind only links a result
          to h1 to h6. Always an h4, under the h3 of its group, so deep
          fields never run out of levels; `.row` removes the heading's look. */}
      <h4 id={anchorId} className={styles.row}>
        {/* The path, not the name: a nested field shows its parents, such as
            "browserInfo.acceptHeaders", so it is clear on its own, also as
            the title of a search result. */}
        <code className={styles.name}>{field.path}</code>

        {/* The type, such as "object", never the schema's name. Each <Sep/>
            keeps the words apart for Pagefind, which would otherwise read
            "amountobject<...>". */}
        <span className={styles.type}>
          <Sep />
          {field.type}
        </span>

        {/* The schema behind the field, as text: a reader recognizes it, such
            as the object `getCustomer` returns. */}
        {field.schemaRef && (
          <span className={styles.schemaRef}>
            <Sep />
            {`<${field.schemaRef}>`}
          </span>
        )}

        {field.format && (
          <span className={styles.format}>
            <Sep />
            {field.format}
          </span>
        )}

        {field.required && (
          <span className={styles.required}>
            <Sep />
            Required
          </span>
        )}

        {field.deprecated && (
          <span className={styles.deprecated}>
            <Sep />
            Deprecated
          </span>
        )}
        {field.badges.map((badge) => (
          <BadgeChip key={badge} badge={badge} />
        ))}

        {/* Last, like Heading.tsx's icon, so it doesn't stand between the
            name and the type. */}
        <a
          href={`#${anchorId}`}
          onClick={handleCopyLink}
          className={styles.anchorLink}
          aria-label={`Copy link to ${field.path}`}
        >
          <LinkIcon />
          {linkCopied && <span className={styles.tooltip}>Copied</span>}
        </a>
      </h4>

      {field.requiredWhen && <p className={styles.condition}>Required when {field.requiredWhen}</p>}

      {(field.description || field.note) && (
        <div className={styles.description}>
          {renderTree(field.description)}
          {renderTree(field.note)}
        </div>
      )}

      {field.enum && field.enum.length > 0 && (
        <p className={styles.enumRow}>
          <span className={styles.metaLabel}>Allowed values</span>
          {field.enum.map((value) => (
            <code key={value} className={styles.enumValue}>
              {value}
            </code>
          ))}
        </p>
      )}

      {field.default !== undefined && (
        <p className={styles.enumRow}>
          <span className={styles.metaLabel}>Default</span>
          <code className={styles.enumValue}>{JSON.stringify(field.default)}</code>
        </p>
      )}

      {/* A schema already open above links back, so it doesn't go on forever. */}
      {field.recursiveRef !== undefined && (
        <p className={styles.recursive}>
          <a href={`#${anchorPrefix}${field.recursiveRef}`}>
            Defined above at{' '}
            {field.recursiveRef === '' ? (field.schemaRef ?? field.type) : field.recursiveRef}
          </a>
        </p>
      )}

      {/* The button that opens the fields: a plus or minus and a count. */}
      {hasChildren && !field.recursiveRef && (
        <button
          type="button"
          className={styles.expandToggle}
          aria-expanded={isOpen}
          aria-controls={`${anchorId}-children`}
          onClick={() => onToggle(anchorId)}
        >
          <span className={styles.expandIcon} aria-hidden="true">
            {isOpen ? <MinusIcon /> : <PlusIcon />}
          </span>
          {isOpen ? 'Hide' : 'Show'} {childCountLabel(field, hasVariants)}
        </button>
      )}

      {hasChildren && !field.recursiveRef && (
        <div id={`${anchorId}-children`} hidden={!isOpen} className={styles.children}>
          {hasVariants ? (
            <VariantTabs
              variants={field.variants ?? []}
              anchorPrefix={anchorPrefix}
              expanded={expanded}
              onToggle={onToggle}
              depth={depth + 1}
            />
          ) : (
            <FieldTree
              fields={field.children}
              anchorPrefix={anchorPrefix}
              expanded={expanded}
              onToggle={onToggle}
              depth={depth + 1}
            />
          )}
        </div>
      )}
    </div>
  );
}

interface VariantTabsProps {
  variants: { label: string; fields: FieldView[] }[];
  anchorPrefix: string;
  expanded: Set<string>;
  onToggle: (path: string) => void;
  depth: number;
}

/**
 * The choices of a `oneOf` or `anyOf` as tabs, not as one list, which would
 * invite a reader to send the fields of two choices at once.
 */
export function VariantTabs({
  variants,
  anchorPrefix,
  expanded,
  onToggle,
  depth,
}: VariantTabsProps) {
  const [active, setActive] = React.useState(0);
  if (variants.length === 0) return null;
  const current = variants[Math.min(active, variants.length - 1)] as {
    label: string;
    fields: FieldView[];
  };

  return (
    <div className={styles.variants}>
      <div className={styles.variantTabs} role="tablist">
        {variants.map((variant, index) => (
          <button
            key={variant.label}
            type="button"
            role="tab"
            aria-selected={index === active}
            className={`${styles.variantTab} ${index === active ? styles.variantTabActive : ''}`}
            onClick={() => setActive(index)}
          >
            {variant.label}
          </button>
        ))}
      </div>
      <FieldTree
        fields={current.fields}
        anchorPrefix={anchorPrefix}
        expanded={expanded}
        onToggle={onToggle}
        depth={depth}
      />
    </div>
  );
}
