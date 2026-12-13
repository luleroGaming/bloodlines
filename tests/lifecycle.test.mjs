import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newWorld, capacity, beginLife, finishLife, finishedThisLife } from '../dist/src/game/state.js';
import { advance } from '../dist/src/game/simulation.js';
import { start } from '../dist/src/game/commands.js';
import { viewActions } from '../dist/src/game/eligibility.js';
import { village } from '../dist/content/village.js';
import { readVillageSave } from '../dist/src/save.js';

const close = (a, b) => assert(Math.abs(a - b) < 1e-8, String(a) + ' != ' + b);
test('Life log keeps activity results across reload and clears only the log on succession', () => {
  const rng = () => 0.25,
    s = newWorld(village, rng);
  for (const id of ['spring.site', 'clearing']) {
    assert(start(village, s, id, 'E'));
    advance(village, s, 80, rng);
  }
  assert.deepEqual(
    s.life.log.map((entry) => entry.message),
    ['Found · Spring', 'Found · Clearing'],
  );
  assert(s.life.log[0].age < s.life.log[1].age);
  const saved = readVillageSave(JSON.stringify(s), village);
  assert.deepEqual(saved.life.log, s.life.log);
  assert.deepEqual(
    [...finishedThisLife(saved)],
    [
      ['spring.site', 1],
      ['clearing', 1],
    ],
  );
  s.life.log[0].age = -1;
  assert.equal(readVillageSave(JSON.stringify(s), village), null);
  finishLife(saved);
  assert.equal(saved.life.log.at(-1).message, 'Life over.');
  assert(beginLife(village, saved, rng));
  assert.equal(saved.life.log?.length ?? 0, 0);
  assert.equal(finishedThisLife(saved).size, 0);
  assert.equal(saved.city.levels.clearing, 1);
  assert.equal(saved.city.levels['spring.site'], 1);
});

test('Death summary lists each upgraded project once at its final level and excludes crew and partial work', () => {
  const rng = () => 0.25,
    s = newWorld(village, rng);
  s.city.levels.home = 1;
  for (const level of [2, 3]) {
    s.city.progress.home = village.activities.home.effort(level) - 1;
    assert(start(village, s, 'home'));
    advance(village, s, 10, rng);
  }
  assert(start(village, s, 'recruit.helper', 'P'));
  advance(village, s, 50, rng);
  assert(s.life.workers.includes('helper'));
  assert(start(village, s, 'workshop'));
  advance(village, s, 5, rng);
  const worked = s.city.progress.workshop;
  finishLife(s);
  assert.deepEqual([...finishedThisLife(s)], [['home', 3]]);
  assert(beginLife(village, s, rng));
  assert.equal(s.city.levels.home, 3);
  close(s.city.progress.workshop, worked / 2);
  assert.equal(finishedThisLife(s).size, 0);
});

test('start, fractional completion, inheritance, and visibility', () => {
  const s = newWorld(village, () => 0.5);
  assert.deepEqual(capacity(village, s), { housing: 10, food: 10, total: 10 });
  const visible = viewActions(village, s).map((action) => action.id);
  assert(visible.includes('plateau'));
  assert(!visible.includes('valley'));
  assert.equal(s.city.population, 8);
  assert(viewActions(village, s).some((x) => x.id === 'guild' && x.reason));
  assert(!viewActions(village, s).some((x) => x.id === 'metrozone'));
  const instant = {
    ...village,
    activities: {
      ...village.activities,
      quick: {
        title: 'Quick',
        group: 'town',
        progress: 'city',
        effort: () => 1,
        modes: { P: () => ({ speed: 4, xp: { STR: 2 } }) },
      },
    },
  };
  assert(start(instant, s, 'quick'));
  advance(instant, s, 1, () => 0.9);
  close(s.city.time, 0.25);
  close(s.life.xp.STR, 0.5);
  assert.equal(s.city.levels.quick, 1);
  assert(start(village, s, 'farm.village'));
  advance(village, s, 1, () => 0.9);
  const worked = s.city.progress['farm.village'];
  assert(worked > 0);
  finishLife(s);
  close(s.city.progress['farm.village'], worked / 2);
  assert(beginLife(village, s, () => 0.5));
  close(s.life.xp.STR, 0);
  assert.equal(s.city.levels.quick, 1);
});

test('fractional levels, persistent mastery and changed life estimate', () => {
  const s = newWorld(village, () => 0.25);
  s.life.xp.STR = 19;
  assert(!start(village, s, 'train.str', 'P', { target: { attribute: 'STR', level: 3 } }));
  assert(start(village, s, 'train.str', 'P', { target: { attribute: 'STR', level: 2 } }));
  advance(village, s, 10, () => 0.9);
  close(s.life.xp.STR, 20);
  assert(!s.active);
  assert(s.city.time < 1);
  const m = s.life.modifier,
    age = s.life.age;
  s.city.levels.home = 1;
  assert.equal(s.life.modifier, m);
  assert.equal(s.life.age, age);
  const practice = s.city.mastery['train.str'];
  finishLife(s);
  assert(beginLife(village, s, () => 0.25));
  close(s.life.xp.STR, 0);
  close(s.city.mastery['train.str'], practice);
});

test('guarantees draw from open capacity and survive hero resets', () => {
  const s = newWorld(village, () => 0.25);
  assert(start(village, s, 'rest.home'));
  advance(village, s, 6, () => 0.99);
  assert.equal(s.city.population, 9);
  advance(village, s, 6, () => 0.99);
  assert.equal(s.city.population, 10);
  advance(village, s, 6, () => 0.99);
  assert.equal(s.city.population, 10);
  s.city.levels['farm.village'] = 12;
  s.city.levels['housing.village'] = 12;
  s.city.population = 16;
  s.city.levels.training = 2;
  advance(village, s, 10, () => 0.99);
  assert.equal(s.city.eligible.instructor, 10);
  finishLife(s);
  beginLife(village, s, () => 0.25);
  assert(start(village, s, 'rest.home'));
  advance(village, s, 14, () => 0.99);
  assert(s.city.unlocks.includes('instructor'));
});

test('Save reader round trips an active game and rejects a different save version', () => {
  const state = newWorld(village, () => 0.25);
  assert(start(village, state, 'farm.village'));
  advance(village, state, 1, () => 0.25);
  const saved = readVillageSave(JSON.stringify(state), village);
  assert.deepEqual(saved, state);
  advance(village, saved, 1, () => 0.25);
  assert(saved.city.progress['farm.village'] > state.city.progress['farm.village']);
  assert.equal(readVillageSave(JSON.stringify({ ...state, version: 1 }), village), null);
  saved.city.progress.removedProject = 1;
  assert.equal(readVillageSave(JSON.stringify(saved), village), null);
});
