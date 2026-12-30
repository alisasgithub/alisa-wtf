import test from 'node:test';
import assert from 'node:assert/strict';
import { pushSurrounding, separateExpanded } from '../src/expansion-layout.ts';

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

test('open images push each other locally while allowing a narrow overlap', () => {
  const a = { ...box(100, 100, 400, 300, true), priority: 1 };
  const b = { ...box(360, 140, 400, 300, true), priority: 2 };
  separateExpanded([a, b], 1400);
  assert.equal(a.top, 100);
  assert.equal(b.top, 140);
  assert.ok(a.left < 100 && b.left > 360);
  assert.ok(100 - a.left > b.left - 360);
  assert.ok(a.left + a.width - b.left <= 37);
  assert.equal(a.width, 400);
  assert.equal(b.width, 400);
});

test('separate open images preserve their individual anchors and sizes', () => {
  const boxes = [box(50, 60, 300, 200, true), box(700, 270, 250, 350, true)];
  const original = structuredClone(boxes);
  separateExpanded(boxes, 1200);
  assert.deepEqual(boxes, original);
});

test('crowded images yield enough size to stay exposed within the viewport', () => {
  const bounds = { left: 0, right: 800, top: 0, bottom: 500 };
  const boxes = [
    { ...box(0, 20, 650, 420, true), bounds, resizable: true },
    { ...box(150, 40, 650, 420, true), bounds, resizable: true, priority: 1 },
  ];
  separateExpanded(boxes, 800);
  for (const item of boxes) {
    assert.ok(item.left >= 0 && item.left + item.width <= 800.01);
    assert.ok(item.top >= 0 && item.top + item.height <= 500.01);
  }
  const [a, b] = boxes;
  const overlapX = Math.min(a.left+a.width,b.left+b.width)-Math.max(a.left,b.left);
  const overlapY = Math.min(a.top+a.height,b.top+b.height)-Math.max(a.top,b.top);
  assert.ok(overlapX <= Math.min(a.width,b.width)*.09+.5 || overlapY <= Math.min(a.height,b.height)*.09+.5);
});

test('three crowded images settle without a pair hiding each other', () => {
  const bounds = { left: 40, right: 1160, top: 50, bottom: 540 };
  const boxes = [[300,50,520,440], [400,130,740,400], [100,200,700,330]].map((values,index) => ({
    ...box(...values, true), bounds, resizable: true, priority: index,
  }));
  separateExpanded(boxes, 1200);
  boxes.forEach((a,index) => boxes.slice(index+1).forEach(b => {
    const overlapX = Math.min(a.left+a.width,b.left+b.width)-Math.max(a.left,b.left);
    const overlapY = Math.min(a.top+a.height,b.top+b.height)-Math.max(a.top,b.top);
    assert.ok(overlapX <= Math.min(a.width,b.width)*.09+.5 || overlapY <= Math.min(a.height,b.height)*.09+.5);
  }));
});
