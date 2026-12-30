import test from 'node:test';
import assert from 'node:assert/strict';
import { bindRipplePointers, bindScrollMotion } from '../src/blob-interactions.ts';
const pointer = (type, pointerType) => Object.assign(new Event(type), { pointerType });

test('touch swipe never starts or resets the ripple, even on a hybrid device', () => {
  const target = new EventTarget();
  const calls = [];
  bindRipplePointers(target, { reveal:()=>calls.push('reveal'), pulse:()=>calls.push('pulse'), stop:()=>calls.push('stop') }, ()=>true);
  for (const type of ['pointerenter','pointerdown','pointermove','pointercancel','pointerleave']) target.dispatchEvent(pointer(type,'touch'));
  assert.deepEqual(calls, []);
  for (const type of ['pointerenter','pointermove','pointerleave']) target.dispatchEvent(pointer(type,'mouse'));
  assert.deepEqual(calls, ['reveal','pulse','stop']);
});

test('scrolling suppresses mouse hover effects until the guard allows them', () => {
  const target = new EventTarget();
  let allowed = false;
  let reveals = 0;
  bindRipplePointers(target, { reveal:()=>reveals++, pulse:()=>{}, stop:()=>{} }, ()=>allowed);
  target.dispatchEvent(pointer('pointerenter','mouse'));
  assert.equal(reveals, 0);
  allowed = true;
  target.dispatchEvent(pointer('pointerenter','mouse'));
  assert.equal(reveals, 1);
});

test('scroll guard holds the current frame through a canceled swipe and momentum', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const target = new EventTarget();
  const states = [];
  bindScrollMotion(target, busy=>states.push(busy));
  target.dispatchEvent(pointer('pointerdown','touch'));
  target.dispatchEvent(pointer('pointercancel','touch'));
  context.mock.timers.tick(100);
  target.dispatchEvent(new Event('scroll'));
  context.mock.timers.tick(179);
  assert.deepEqual(states, [true]);
  context.mock.timers.tick(1);
  assert.deepEqual(states, [true,false]);
});
