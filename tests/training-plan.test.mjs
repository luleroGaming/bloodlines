import { test } from 'node:test';
import assert from 'node:assert/strict';
import { village } from '../dist/content/village.js';
import { newWorld, remainingLife } from '../dist/src/game/state.js';
import { selectProject, start, togglePin } from '../dist/src/game/commands.js';
import { advance } from '../dist/src/game/simulation.js';
import { pinnedTrainingPlan, pinnedWork } from '../dist/src/game/training-plan.js';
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

test('Selection preserves running work and a saved repeat clears only at its target', () => {
  const state = newWorld(village);
  state.life.modifier = 1;
  state.city.mastery.training = 40;
  state.city.progress.training = village.activities.training.effort(1) - 0.01;
  assert(start(village, state, 'home'));
  advance(village, state, 1, () => .99);
  const homeProgress = state.city.progress.home;
  assert(selectProject(village, state, { id: 'training', mode: 'P', repeat: 2 }));
  assert.equal(state.active.id, 'home');
  assert.equal(state.city.progress.home, homeProgress);
  const saved = readVillageSave(JSON.stringify(state), village);
  const work = pinnedWork(village, saved);
  assert.equal(work.repeat, 2);
  assert(start(village, saved, work.id, work.mode, { repeat: work.repeat }));
  advance(village, saved, 1, () => .99);
  assert.equal(saved.city.levels.training, 1);
  assert.equal(saved.pinned, 'training');
  saved.city.progress.training = village.activities.training.effort(2) - 0.01;
  advance(village, saved, 1, () => .99);
  assert.equal(saved.city.levels.training, 2);
  assert.equal(saved.pinned, undefined);
  assert.equal(saved.pinnedRepeat, undefined);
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
