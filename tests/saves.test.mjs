import { village as d } from '../dist/content/village.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance } from '../dist/src/game/simulation.js';
import { attack, encounter, encounterStatus } from '../dist/src/game/combat.js';
import { start } from '../dist/src/game/commands.js';
import { newWorld, stopActivity } from '../dist/src/game/state.js';
import { readVillageSave } from '../dist/src/save.js';

const rng = () => 0.25;
const load = (state) => readVillageSave(JSON.stringify(state), d);
const fresh = () => newWorld(d, rng);
const lift = { id: 'train.str', mode: 'P', target: { attribute: 'STR', level: 2 } };
test('Loading keeps active work and discards obsolete queued steps', () => {
  const s = fresh();
  assert(start(d, s, lift.id, lift.mode, lift));
  const resumed = load({ ...s, sequence: [lift, { id: 'home', mode: 'P' }], sequenceIndex: 0 });
  assert.deepEqual(resumed, s);
  advance(d, resumed, 30, rng);
  assert.equal(resumed.active, null);
  assert.equal(resumed.city.progress.home, undefined);
  assert(start(d, resumed, 'spring.site', 'E'));
  advance(d, resumed, 30, rng);
  assert.equal(resumed.city.levels['spring.site'], 1);
});

test('Save validation rejects inconsistent clocks, equipment, choices and combat data', () => {
  for (const mutate of [
    (s) => (s.city.month = 999),
    (s) => (s.city.levels.home = -2),
    (s) => (s.life.modifier = null),
    (s) => (s.life.equipped.tool = 'axe'),
    (s) => (s.life.cooldown.unknown = 2),
    (s) => (s.support.gold = 'gather.wood'),
    (s) => (s.life.progress['recruit.helper.X'] = 0.5),
    (s) => (s.active = { ...lift, mode: 'constructor' }),
    (s) => (s.active = { ...lift, target: { attribute: 'bad', level: 2 } }),
    (s) => (s.active = { ...lift, target: { attribute: 'INT', level: 2 } }),
    (s) => (s.active = { ...lift, target: { attribute: 'STR', level: 3 } }),
    (s) => (s.active = { id: 'home', mode: 'P', repeat: 4 }),
    (s) => (s.life.combat = { id: 'spar' }),
    (s) => (s.life.recovery = { remaining: -1, until: 10 }),
  ]) {
    const s = fresh();
    mutate(s);
    assert.equal(load(s), null, String(mutate));
  }
});

test('Recruitment, combat, recovery and cooldown survive saves', () => {
  const s = fresh();
  assert(start(d, s, 'recruit.helper', 'F'));
  advance(d, s, 1, rng);
  assert.deepEqual(load(s), s);
  stopActivity(s);
  assert(encounterStatus(d, s, 'spar').available);
  assert(encounter(d, s, 'spar'));
  attack(d, s, () => 0.99);
  const resumed = load(s);
  assert.deepEqual(resumed, s);
  resumed.life.combat.hero.hp = 1;
  attack(d, resumed, () => 0);
  assert(resumed.life.recovery);
  assert.deepEqual(load(resumed), resumed);
  assert(!encounterStatus(d, resumed, 'spar').available);
  assert(!encounter(d, resumed, 'spar'));
  advance(d, resumed, 100, rng);
  assert(encounterStatus(d, resumed, 'spar').available);
});
