import { village as d } from '../dist/content/village.js';
import { activityChoice, actionOptions, monthsToTarget } from '../dist/src/game/targets.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance } from '../dist/src/game/simulation.js';
import { start, togglePin } from '../dist/src/game/commands.js';
import { activeProgress, activityDetails } from '../dist/src/game/planning.js';
import { lifeEstimate, lifespanBreakdown, newWorld, threshold } from '../dist/src/game/state.js';

const rng = () => 0.25;
const fresh = () => newWorld(d, rng);
const lift = { id: 'train.str', mode: 'P', target: { attribute: 'STR', level: 2 } };
test('Training commands and progress agree on the next level without a browser', () => {
  const s = fresh();
  const choice = () => activityChoice(d, s, 'train.str', 'P', 'STR');
  const estimate = () => monthsToTarget(s, choice().target, activityDetails(d, s, lift.id, lift.mode).xp);
  assert.equal(estimate(), 3);
  assert.deepEqual(choice(), lift);
  assert(start(d, s, lift.id, lift.mode, choice()));
  const { months, bar } = activeProgress(d, s);
  assert.equal(bar.max, threshold(2));
  advance(d, s, months / 2, rng);
  assert.equal(estimate(), months / 2);
  assert(Math.abs(activeProgress(d, s).bar.value - bar.max / 2) < 1e-8);
  advance(d, s, months / 2 + 0.01, rng);
  assert.equal(activeProgress(d, s), undefined);
  assert.equal(choice().target.level, 3);
  assert.equal(estimate(), 6);
});

test('Project details and pin commands enforce the same restrictions', () => {
  const s = fresh();
  for (const id of ['train.str', 'woodshed', 'home']) {
    const allowed = id === 'home';
    assert.equal(activityDetails(d, s, id, 'P').canPin, allowed);
    togglePin(d, s, id, 'P');
    assert.equal(s.pinned, allowed ? id : undefined);
  }
  togglePin(d, s, 'home', 'P');
  assert.equal(s.pinned, undefined);
});

test('Target and repeat rules agree with available controls', () => {
  const s = fresh();
  const options = (id) => actionOptions(d, s, id, 'P');
  assert.deepEqual(options('train.str').targets, ['STR']);
  assert.deepEqual(options('job.manual').targets, []);
  assert.equal(options('home').repeat, undefined);
  s.city.mastery['job.manual'] = 12;
  assert(options('job.manual').targets.includes('STR'));
  assert(!options('job.manual').custom);
  s.city.mastery.home = 36;
  assert.deepEqual(options('home').repeat, { min: 1, max: 3 });
  assert(!start(d, s, 'home', 'P', { repeat: 4 }));
  assert(!start(d, s, lift.id, lift.mode, { repeat: 1 }));
  assert(start(d, s, lift.id, lift.mode, lift));
  advance(d, s, 20, rng);
  assert.equal(s.life.xp.STR, threshold(2));
  assert.equal(s.active, null);
});

test('Hero lists only active lifespan bonuses and agrees with the header', () => {
  const s = fresh();
  assert.deepEqual(lifespanBreakdown(d, s), { base: 56 * 12, bonuses: [], total: 56 * 12 });
  s.city.levels = { home: 1, spring: 1, water: 1, sanitation: 2 };
  const { bonuses, total } = lifespanBreakdown(d, s);
  assert.deepEqual(
    bonuses.map((b) => b.months),
    [18, 12, 24, 48],
  );
  assert.equal(total, 64.5 * 12);
  assert.equal(lifeEstimate(d, s), total);
});
