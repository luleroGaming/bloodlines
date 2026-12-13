import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElapsedRuntime, createStepRuntime } from '../dist/src/runtime.js';
import { start } from '../dist/src/game/commands.js';

test('Elapsed clock applies speed changes only to future work and excludes paused time', () => {
  let total = 0;
  const clock = createElapsedRuntime(1000, (months) => (total += months) < 10);
  clock.resume(0);
  clock.resume(250);
  clock.setSpeed(100, 500);
  clock.pause(520);
  assert.equal(total, 2.5);
  clock.update(1500);
  clock.resume(2000);
  clock.update(2100);
  assert.equal(total, 12.5);
  assert(clock.paused);
  clock.update(3000);
  assert.equal(total, 12.5);
});

test('Step clock preserves fractions, stops on completion and resets on restart', () => {
  let hits = 0;
  const clock = createStepRuntime(500, () => ++hits !== 2);
  clock.start(0);
  clock.pause(300);
  clock.resume(800);
  clock.update(1000);
  assert.equal(hits, 1);
  clock.update(3000);
  assert.equal(hits, 2);
  assert(clock.paused);
  clock.start(4000);
  clock.update(4499);
  assert.equal(hits, 2);
  clock.update(4500);
  assert.equal(hits, 3);
});
