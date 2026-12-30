import test from 'node:test';
import assert from 'node:assert/strict';
import { readAge } from '../src/relative-time.ts';

const now = Date.parse('2026-12-30T12:00:00Z');
test('read dates cover recent and historical metadata', () => {
  assert.equal(readAge('2026-12-30T07:00:00Z', now), 'Read 5 hours ago');
  assert.equal(readAge('2022-12-30T12:00:00Z', now), 'Read 4 years ago');
  assert.equal(readAge('2026-12-29T12:00:00Z', now), 'Read 1 day ago');
  assert.equal(readAge('2026-12-30T11:59:40Z', now), 'Read just now');
});
test('missing or future dates do not produce misleading ages', () => {
  assert.equal(readAge('invalid', now), '');
  assert.equal(readAge('2027-01-01T12:00:00Z', now), 'Read just now');
});
