import { test } from 'node:test';
import assert from 'node:assert/strict';
import { village } from '../dist/content/village.js';
import { newWorld, remainingLife } from '../dist/src/game/state.js';
import { start, togglePin } from '../dist/src/game/commands.js';
import { advance } from '../dist/src/game/simulation.js';
import { pinnedTrainingPlan } from '../dist/src/game/training-plan.js';
import { readVillageSave } from '../dist/src/save.js';

test('A fresh Home I recommendation improves the finish and successive drills fit the build into a life', () => {
  const state = newWorld(village);
  state.life.modifier = 1;
  togglePin(village, state, 'home', 'P');
  const before = JSON.stringify(state);
  const plan = pinnedTrainingPlan(village, state);
  assert(plan.direct > remainingLife(village, state));
  assert(plan.total < plan.direct);
  assert.equal(JSON.stringify(state), before);
  let trained = 0;
  for (let next; (next = pinnedTrainingPlan(village, state));) {
    assert(++trained < 30);
    const step = next.choice;
    assert(start(village, state, step.id, step.mode, step));
    advance(village, state, 480, () => .99);
  }
  assert(trained > 1);
  assert(start(village, state, 'home'));
  advance(village, state, 480, () => .99);
  assert.equal(state.city.levels.home, 1);
  assert(!state.life.ended);
});

test('A craft pin survives a save and clears when the item is made', () => {
  const state = newWorld(village);
  state.city.levels.bench = 1;
  togglePin(village, state, 'axe', 'K');
  const saved = readVillageSave(JSON.stringify(state), village);
  assert.equal(saved.pinned, 'axe');
  assert(start(village, saved, 'axe', 'K'));
  advance(village, saved, 480, () => .99);
  assert(saved.life.owned.includes('axe'));
  assert.equal(saved.pinned, undefined);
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
