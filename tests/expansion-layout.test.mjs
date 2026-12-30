import test from 'node:test';
import assert from 'node:assert/strict';
import { pushSurrounding } from '../src/expansion-layout.ts';

const box = (left, top, width = 100, height = 100, expanded = false) => ({ left, top, width, height, expanded, padding: 0 });

test('pressure pushes neighbors away above, below, left and right', () => {
  const center = box(300, 300, 300, 300, true);
  const neighbors = [box(270, 400), box(530, 400), box(400, 270), box(400, 530)];
  const distant = box(1000, 1000);
  pushSurrounding([center, ...neighbors, distant], 1400);
  assert.ok(neighbors[0].left < 270);
  assert.ok(neighbors[1].left > 530);
  assert.ok(neighbors[2].top < 270);
  assert.ok(neighbors[3].top > 530);
  assert.deepEqual(center, box(300, 300, 300, 300, true));
  assert.deepEqual(distant, box(1000, 1000));
});

test('diagonal neighbors move outward on both axes', () => {
  const neighbor = box(540, 540);
  pushSurrounding([box(300, 300, 300, 300, true), neighbor], 1400);
  assert.ok(neighbor.left > 540);
  assert.ok(neighbor.top > 540);
});

test('resting layouts remain exact when nothing is expanded', () => {
  const boxes = [box(10, 0), box(105, 0), box(10, 95)];
  const original = structuredClone(boxes);
  pushSurrounding(boxes, 600);
  assert.deepEqual(boxes, original);
});

test('edge pressure propagates while keeping neighbors partly visible', () => {
  const boxes = [box(0, 0, 300, 300, true), box(240, 40), box(340, 40), box(430, 40)];
  pushSurrounding(boxes, 540);
  for (const item of boxes) {
    assert.ok(Number.isFinite(item.left) && Number.isFinite(item.top));
    assert.ok(item.top >= 0);
    assert.ok(item.left >= -item.width * .35);
    assert.ok(item.left <= 540 - item.width * .65);
  }
  assert.ok(boxes[3].left !== 430 || boxes[3].top !== 40);
});

test('coincident centers separate locally without an extreme displacement', () => {
  const neighbor = box(400, 400);
  pushSurrounding([box(300, 300, 300, 300, true), neighbor], 1400);
  assert.ok(neighbor.left > 400 && neighbor.left < 650);
  assert.equal(neighbor.top, 400);
});
