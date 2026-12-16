import { test } from 'node:test';
import assert from 'node:assert/strict';
import { village } from '../dist/content/village.js';
import { newWorld, remainingLife, finishLife, beginLife } from '../dist/src/game/state.js';
import { start } from '../dist/src/game/commands.js';
import { advance } from '../dist/src/game/simulation.js';
import { forecastEducation, forecastPlan, planForecastKey, reachImprovement } from '../dist/src/game/plan-forecast.js';
import { addToPlan, moveInPlan } from '../dist/src/game/plan.js';
import { readVillageSave } from '../dist/src/save.js';
import { educationCache } from '../dist/src/ui/education-cache.js';

test('Preview reuse holds through redraws and active ticks, then refreshes at the next idle decision', () => {
  const state = newWorld(village);
  addToPlan(village, state, { id: 'home', mode: 'P' });
  let calls = 0;
  const cache = educationCache(village, (...args) => { calls++; return forecastEducation(...args); });
  const first = cache.read(state);
  assert.equal(cache.read(state), first);
  assert(start(village, state, 'job.manual'));
  advance(village, state, 10, () => .99);
  assert.equal(cache.read(state), first);
  assert.equal(calls, 1);
  state.active = null;
  assert.notEqual(cache.read(state), first);
  assert.equal(calls, 2);
});

test('The full training forecast is pure and can be replayed one drill at a time', () => {
  const state = newWorld(village);
  state.life.modifier = 1;
  addToPlan(village, state, { id: 'home', mode: 'P' });
  addToPlan(village, state, { id: 'workshop', mode: 'P' });
  const before = JSON.stringify(state);
  const forecast = forecastEducation(village, state);
  assert(forecast.steps.length > 1);
  assert(reachImprovement(forecast.direct, forecast.after) > 0);
  assert.equal(JSON.stringify(state), before);
  for (const { choice, key } of forecast.steps) {
    assert.equal(planForecastKey(state), key);
    assert(start(village, state, choice.id, choice.mode, choice));
    advance(village, state, remainingLife(village, state), undefined, true);
  }
  assert.equal(planForecastKey(state), forecast.endKey);
  const after = forecastPlan(village, state, state.plan);
  assert.equal(after.completed, forecast.after.completed);
  assert.equal(after.fraction, forecast.after.fraction);
});

test('Moving orders keeps the current routine; completing one leaves the rest waiting across lives', () => {
  const state = newWorld(village);
  state.city.levels.bench = 1;
  state.city.progress.home = village.activities.home.effort(1) - .01;
  addToPlan(village, state, { id: 'home', mode: 'P' });
  addToPlan(village, state, { id: 'axe', mode: 'K' });
  assert(start(village, state, 'home'));
  moveInPlan(state, 1, -1);
  assert.equal(state.active.id, 'home');
  advance(village, state, 1, () => .99);
  assert.deepEqual(state.plan.map(({ id }) => id), ['axe']);
  assert.equal(state.active, null);
  const saved = readVillageSave(JSON.stringify(state), village);
  finishLife(saved);
  assert(beginLife(village, saved));
  assert.deepEqual(saved.plan.map(({ id }) => id), ['axe']);
});

test('A saved repeat waits through intermediate completions and clears at its target', () => {
  const state = newWorld(village);
  state.life.modifier = 1;
  state.city.mastery.training = 40;
  state.city.progress.training = village.activities.training.effort(1) - 0.01;
  assert(addToPlan(village, state, { id: 'training', mode: 'P', repeat: 2 }));
  const saved = readVillageSave(JSON.stringify(state), village);
  const work = saved.plan[0];
  assert.equal(work.repeat, 2);
  assert(start(village, saved, work.id, work.mode, work));
  advance(village, saved, 1, () => .99);
  assert.equal(saved.city.levels.training, 1);
  assert.equal(saved.plan[0].id, 'training');
  saved.city.progress.training = village.activities.training.effort(2) - 0.01;
  advance(village, saved, 1, () => .99);
  assert.equal(saved.city.levels.training, 2);
  assert.deepEqual(saved.plan, []);
});

test('Old pins become the first order and a future blocked order stops the forecast', () => {
  const state = newWorld(village);
  const old = readVillageSave(JSON.stringify({ ...state, pinned: 'spring.site' }), village);
  assert.equal(old.plan[0].id, 'spring.site');
  old.plan.push({ id: 'woodshed', mode: 'P' });
  const result = forecastPlan(village, old, old.plan);
  assert.equal(result.completed, 1);
  assert.match(result.blocked, /Home II/);
});

test('The developer setting bypasses mastery without changing it or normal start requirements', () => {
  const state = newWorld(village);
  const target = { target: { attribute: 'STR', level: 4 } };
  assert(!start(village, state, 'train.str', 'P', target));
  state.devUnlockQol = true;
  assert(start(village, state, 'train.str', 'P', target));
  assert.deepEqual(state.city.mastery, {});
  assert(!start(village, state, 'train.super.str', 'P', target));
  const raw = JSON.stringify(state);
  assert.equal(readVillageSave(raw, village), null);
  assert.deepEqual(readVillageSave(raw, village, true).active.target, target.target);
});
