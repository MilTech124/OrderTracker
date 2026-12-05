import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const version = (src) => src.match(/TERMS_VERSION = '([^']+)'/)[1];

test('wersja regulaminu jest taka sama w kliencie i na serwerze', () => {
  assert.equal(version(read('../src/lib/legal.js')), version(read('../../server/lib/terms.js')));
});
