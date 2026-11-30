import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prependLanguage } from '../../dist/core/page-paths.js';

test('a path in the default language stays as it is', () => {
  assert.equal(prependLanguage('/guide', 'en', 'en'), '/guide');
  assert.equal(prependLanguage('/', 'en', 'en'), '/');
});

test('a path in another language starts with the language in lowercase', () => {
  assert.equal(prependLanguage('/guide', 'pt-BR', 'en'), '/pt-br/guide');
  assert.equal(
    prependLanguage('/api/shop/create-payment', 'de', 'en'),
    '/de/api/shop/create-payment',
  );
});

test('the home page in another language is the language alone', () => {
  assert.equal(prependLanguage('/', 'de', 'en'), '/de');
});
