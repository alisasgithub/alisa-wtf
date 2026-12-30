import test from 'node:test';
import assert from 'node:assert/strict';
import { contentSources, newestBlocks } from '../src/content-sources.ts';

test('home includes the three scavenged sources and the article channel', () => {
  assert.equal(contentSources.filter(source => source.kind === 'scavenged').length, 3);
  assert.ok(contentSources.some(source => source.slug === 'i-will-or-have-read-this'));
  assert.ok(contentSources.every(source => typeof source.load === 'function'));
});
test('home selects six latest unique blocks by timestamp rather than source position', () => {
  const blocks = Array.from({ length: 9 }, (_, index) => ({ arenaUrl: `block/${index}`, addedAt: `2026-12-${String(index+1).padStart(2,'0')}T12:00:00Z` }));
  const input = [...blocks, { arenaUrl: 'block/8', addedAt: '2026-12-20T12:00:00Z' }, { arenaUrl: 'undated' }];
  const result = newestBlocks(input);
  assert.deepEqual(result.map(block=>block.arenaUrl), ['block/8','block/7','block/6','block/5','block/4','block/3']);
  assert.equal(input.length, 11);
});
