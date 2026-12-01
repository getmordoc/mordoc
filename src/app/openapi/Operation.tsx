/*
 * An API page: the method and path, the text, the request and the responses,
 * each with its examples.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import React, { useCallback, useEffect, useState } from 'react';
import Markdoc from '@markdoc/markdoc';
import { useLoaderData, useLocation } from 'react-router';
import { contentComponents } from '../components/component-map.js';
import { Footer } from '../layout/footer/Footer.js';
import { useMordocData } from '../data-context.js';
import { Breadcrumb } from '../layout/breadcrumb/Breadcrumb.js';
import { useBreadcrumbEntries } from '../layout/breadcrumb/useBreadcrumb.js';
import { Endpoint } from './Endpoint.js';
import { RequestExamplePanel, ResponseExamplePanel } from './ExamplePanel.js';
import { FieldTree } from './FieldTree.js';
import type { FieldView, OperationView } from '../../types/api.js';
import styles from './Operation.module.css';
import typography from '../components/Typography.module.css';

/** The anchor ids of every parent of a field, from its dotted path. */
function ancestorsOf(anchorId: string): string[] {
  const parts = anchorId.split('.');
  const out: string[] = [];
  for (let i = 1; i < parts.length; i += 1) {
    out.push(parts.slice(0, i).join('.'));
  }
  return out;
}

interface ParamGroupProps {
  title: string;
  fields: FieldView[];
  expanded: Set<string>;
  onToggle: (path: string) => void;
}

/** One group of parameters, such as "Path parameters"; nothing when empty. */
function ParamGroup({ title, fields, expanded, onToggle }: ParamGroupProps) {
  if (fields.length === 0) return null;
  return (
    <div className={styles.subsection}>
      <h3 className={styles.subsectionTitle}>{title}</h3>
      <FieldTree fields={fields} anchorPrefix="" expanded={expanded} onToggle={onToggle} />
    </div>
  );
}

/**
 * An API page, in place of `Content` for a page with `kind: 'operation'`: it
 * places the columns of fields and examples and the footer, in the same
 * header and side navigation. Its text is always English, so the article
 * and the examples have `lang="en"`. Its `OperationView` comes in like a
 * page's data and was made in the build, so the browser needs no OpenAPI
 * library. The request and the responses each keep their examples in view
 * next to their own fields.
 */
export function Operation() {
  const view = useLoaderData() as OperationView;
  const { site } = useMordocData();
  const { hash } = useLocation();
  const breadcrumb = useBreadcrumbEntries();

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(
    () => view.responses[0]?.status,
  );

  const toggle = useCallback((anchorId: string) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(anchorId)) next.delete(anchorId);
      else next.add(anchorId);
      return next;
    });
  }, []);

  useEffect(() => {
    document.title = `${view.summary} — ${site.name}`;
  }, [view.summary, site.name]);

  // Nested fields start closed, so a link to one opens its parents first,
  // and for a response field also its tab, which is the only one shown.
  useEffect(() => {
    if (!hash || hash.length < 2) return;
    const anchorId = decodeURIComponent(hash.slice(1));

    const targetResponse = view.responses.find((r) => anchorId.startsWith(`response-${r.status}-`));
    if (targetResponse) setSelectedStatus(targetResponse.status);

    const ancestors = ancestorsOf(anchorId);
    if (ancestors.length > 0) {
      setExpanded((previous) => new Set([...previous, ...ancestors]));
    }
    // One frame later, the opened fields are on the page, and it can scroll.
    const frame = requestAnimationFrame(() => {
      document.getElementById(anchorId)?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, view.responses]);

  const narrative = view.narrative
    ? Markdoc.renderers.react(view.narrative, React, { components: contentComponents })
    : null;

  const hasBody = (view.requestBody?.fields.length ?? 0) > 0;
  const selectedResponse =
    view.responses.find((r) => r.status === selectedStatus) ?? view.responses[0];

  return (
    <div className={styles.page}>
      <article className={styles.articleArea} lang="en" data-pagefind-body>
        <div className={styles.breadcrumbRow} data-pagefind-ignore>
          <Breadcrumb entries={breadcrumb} />
        </div>

        <header>
          <h1 className={typography.title} data-pagefind-meta="title">
            {view.summary}
          </h1>
          {view.deprecated && <p className={styles.deprecated}>This operation is deprecated.</p>}
          <Endpoint method={view.method} path={view.path} />
        </header>

        <hr className={styles.separator} />

        {narrative && <div className={`${styles.narrative} ${typography.prose}`}>{narrative}</div>}

        {/* Always: an operation without parameters or a body still has a
            cURL sample. */}
        <section className={styles.sectionRow}>
          <div className={styles.fieldsCol}>
            <h2 className={styles.sectionTitle}>Request</h2>

            <ParamGroup
              title="Path parameters"
              fields={view.parameters.path}
              expanded={expanded}
              onToggle={toggle}
            />
            <ParamGroup
              title="Query parameters"
              fields={view.parameters.query}
              expanded={expanded}
              onToggle={toggle}
            />
            <ParamGroup
              title="Header parameters"
              fields={view.parameters.header}
              expanded={expanded}
              onToggle={toggle}
            />
            <ParamGroup
              title="Cookie parameters"
              fields={view.parameters.cookie}
              expanded={expanded}
              onToggle={toggle}
            />

            {hasBody && view.requestBody && (
              <div className={styles.subsection}>
                <h3 className={styles.subsectionTitle}>
                  Body
                  <span className={styles.mediaType}>{view.requestBody.mediaType}</span>
                </h3>
                <FieldTree
                  fields={view.requestBody.fields}
                  anchorPrefix=""
                  expanded={expanded}
                  onToggle={toggle}
                />
              </div>
            )}
          </div>
          <div className={styles.railCol} data-pagefind-ignore>
            <RequestExamplePanel view={view} />
          </div>
        </section>

        {view.responses.length > 0 && selectedResponse && (
          <section className={styles.sectionRow}>
            <div className={styles.fieldsCol}>
              <h2 className={styles.sectionTitle}>Response</h2>

              {view.responses.length > 1 && (
                <div className={styles.statusTabs} role="tablist">
                  {view.responses.map((response) => (
                    <button
                      key={response.status}
                      type="button"
                      role="tab"
                      aria-selected={response.status === selectedResponse.status}
                      className={`${styles.statusTab} ${
                        response.status === selectedResponse.status ? styles.statusTabActive : ''
                      }`}
                      onClick={() => setSelectedStatus(response.status)}
                    >
                      <span className={styles.statusCode}>{response.status}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* An enrichment file can't change a response's description,
                  only its fields. */}
              {selectedResponse.description && (
                <p className={styles.responseDescription}>{selectedResponse.description}</p>
              )}

              {selectedResponse.fields.length > 0 && (
                <div className={styles.subsection}>
                  <h3 className={styles.subsectionTitle}>Body</h3>
                  <FieldTree
                    fields={selectedResponse.fields}
                    anchorPrefix={`response-${selectedResponse.status}-`}
                    expanded={expanded}
                    onToggle={toggle}
                  />
                </div>
              )}
            </div>
            <div className={styles.railCol} data-pagefind-ignore>
              <ResponseExamplePanel
                key={selectedResponse.status}
                view={view}
                status={selectedResponse.status}
                mediaType={selectedResponse.mediaType}
              />
            </div>
          </section>
        )}
      </article>

      <div className={styles.footerArea}>
        <Footer />
      </div>
    </div>
  );
}
