/*
 * The examples next to the request and the responses of an API page.
 *
 * Copyright (c) 2026 The Mordoc Authors
 * SPDX-License-Identifier: MIT
 * See the LICENSE and AUTHORS files in the root of this repository.
 */

import { useState, type CSSProperties } from 'react';
import { CodeBlock } from '../components/code-block/CodeBlock.js';
import type { ExampleView, OperationView } from '../../types/api.js';
import styles from './ExamplePanel.module.css';

// The request and the responses each have their own column of examples,
// which stays in view next to their fields (see Operation.module.css). Each
// is one card: a cURL sample sends the example's body, so the example isn't
// shown a second time next to it.

/** One code sample matching a language and a request example, or the closest fallback. */
function pickSample(
  samples: OperationView['samples'],
  language: string,
  forExample: string,
): OperationView['samples'][number] | undefined {
  return (
    samples.find((s) => s.language === language && s.forExample === forExample) ??
    samples.find((s) => s.language === language) ??
    samples[0]
  );
}

/**
 * The examples of a webhook's body: JSON only, with a list of examples when
 * there is more than one, because a webhook has no code sample. It is like
 * `ResponseExamplePanel`, but picks its example itself instead of by
 * `status`.
 */
function WebhookPayloadPanel({ requests }: { requests: ExampleView[] }) {
  const [active, setActive] = useState(0);
  if (requests.length === 0) return null;

  const current = requests[Math.min(active, requests.length - 1)] as ExampleView;

  return (
    <div className={styles.panel}>
      <section className={styles.group}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>Example payload</h2>
          <div className={styles.headerControls}>
            {requests.length > 1 && (
              <select
                className={styles.select}
                style={
                  {
                    '--select-chars': Math.max(...requests.map((r) => r.label.length)),
                  } as CSSProperties
                }
                value={Math.min(active, requests.length - 1)}
                onChange={(event) => setActive(Number(event.target.value))}
                aria-label="Choose payload example"
              >
                {requests.map((req, index) => (
                  <option key={req.key} value={index}>
                    {req.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <CodeBlock language="json" content={JSON.stringify(current.json, null, 2)} />
      </section>
    </div>
  );
}

/**
 * The examples of the request: a card with the language, only cURL for now,
 * a list of examples when there is more than one, and the code sample.
 */
export function RequestExamplePanel({ view }: { view: OperationView }) {
  const requests = view.examples.filter((e) => e.kind === 'request');
  const [activeLanguage, setActiveLanguage] = useState(0);
  const [activeExample, setActiveExample] = useState(0);

  // A webhook has no code sample, so it shows only the JSON.
  if (view.isWebhook) return <WebhookPayloadPanel requests={requests} />;

  const languages = [...new Set(view.samples.map((s) => s.language))];

  if (languages.length === 0) return null;

  const language = languages[Math.min(activeLanguage, languages.length - 1)] as string;
  const example = requests[Math.min(activeExample, requests.length - 1)] as ExampleView | undefined;
  const sample = pickSample(view.samples, language, example?.key ?? '');
  if (!sample) return null;

  return (
    <div className={styles.panel}>
      <section className={styles.group}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>Example request</h2>
          <div className={styles.headerControls}>
            {languages.length > 1 && (
              <div className={styles.tabs} role="tablist">
                {languages.map((lang, index) => (
                  <button
                    key={lang}
                    type="button"
                    role="tab"
                    aria-selected={index === activeLanguage}
                    className={`${styles.tab} ${index === activeLanguage ? styles.tabActive : ''}`}
                    onClick={() => setActiveLanguage(index)}
                  >
                    {lang === 'curl' ? 'cURL' : lang}
                  </button>
                ))}
              </div>
            )}

            {requests.length > 1 && (
              <select
                className={styles.select}
                // As wide as the longest label; see .select in
                // ExamplePanel.module.css.
                style={
                  {
                    '--select-chars': Math.max(...requests.map((r) => r.label.length)),
                  } as CSSProperties
                }
                value={Math.min(activeExample, requests.length - 1)}
                onChange={(event) => setActiveExample(Number(event.target.value))}
                aria-label="Choose request example"
              >
                {requests.map((req, index) => (
                  <option key={req.key} value={index}>
                    {req.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <CodeBlock language={sample.language} content={sample.code} />
      </section>
    </div>
  );
}

/**
 * The examples of the response whose status is chosen in the tabs next to
 * it. The parent mounts it again (`key`) when `status` changes, so the chosen
 * example starts over.
 */
export function ResponseExamplePanel({
  view,
  status,
  mediaType,
}: {
  view: OperationView;
  status: string;
  mediaType: string | null;
}) {
  const [active, setActive] = useState(0);
  const responses = view.examples.filter((e) => e.kind === 'response' && e.status === status);
  if (responses.length === 0) return null;

  const current = responses[Math.min(active, responses.length - 1)] as ExampleView;

  return (
    <div className={styles.panel}>
      <section className={styles.group}>
        <div className={styles.groupHeader}>
          <h2 className={styles.groupTitle}>Example response</h2>
          <div className={styles.headerControls}>
            {responses.length > 1 && (
              <select
                className={styles.select}
                style={
                  {
                    '--select-chars': Math.max(...responses.map((r) => r.label.length)),
                  } as CSSProperties
                }
                value={Math.min(active, responses.length - 1)}
                onChange={(event) => setActive(Number(event.target.value))}
                aria-label="Choose response example"
              >
                {responses.map((res, index) => (
                  <option key={res.key} value={index}>
                    {res.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {mediaType && <p className={styles.contentType}>{mediaType}</p>}

        <CodeBlock language="json" content={JSON.stringify(current.json, null, 2)} />
      </section>
    </div>
  );
}
