import { test } from 'node:test';
import assert from 'node:assert/strict';
import { village as d } from '../dist/content/village.js';
import { readVillageSave } from '../dist/src/save.js';
import {
  newWorld,
  beginLife,
  attributeLevel,
  threshold,
  lifeEstimate,
  capacity,
} from '../dist/src/game/state.js';
import { advance } from '../dist/src/game/simulation.js';
import { start } from '../dist/src/game/commands.js';
import { quote } from '../dist/src/game/production.js';
import { encounter, attack } from '../dist/src/game/combat.js';

test('A typical founder needs preparation for construction and can earn two upgrades', () => {
  const rng = () => 0.25; // Exactly the estimated lifespan
  const work = (s, id, months = 600) => {
    assert(start(d, s, id));
    advance(d, s, months, rng);
    s.active = null;
  };
  for (const id of ['home', 'workshop', 'training', 'bench', 'farm.village', 'housing.village']) {
    const s = newWorld(d, rng);
    work(s, id);
    assert(s.life.ended && !s.city.levels[id] && s.city.progress[id] > 0, id);
  }
  const casual = newWorld(d, rng);
  work(casual, 'train.str', 40);
  work(casual, 'home');
  assert.equal(casual.city.levels.home, 1);
  assert(casual.city.time > 300 && casual.city.time < 480);
  const prepared = newWorld(d, rng);
  work(prepared, 'train.str', 40);
  work(prepared, 'train.dex', 40);
  work(prepared, 'workshop');
  work(prepared, 'home');
  assert.equal(prepared.city.levels.workshop, 1);
  assert.equal(prepared.city.levels.home, 1);
  assert(prepared.city.time > 400 && prepared.city.time < 480);
});

test('Quick scouting leads to a substantial expedition with inherited wood yield', () => {
  const rng = () => 0.25,
    s = newWorld(d, rng);
  const wood = () => quote(d, s, 'gather.wood').make.wood;
  const base = wood();
  assert(!start(d, s, 'forest.deep', 'E'));
  assert(start(d, s, 'clearing', 'E'));
  advance(d, s, 60, rng);
  assert(s.city.levels.clearing && s.city.time < 40);
  assert(start(d, s, 'forest.deep', 'E'));
  advance(d, s, 600, rng);
  assert(s.city.levels['forest.deep'] && s.city.time > 300 && !s.life.ended);
  assert(start(d, s, 'rest.home'));
  advance(d, s, 600, rng);
  assert(beginLife(d, s, rng));
  assert.equal(wood(), base * 1.7);
});

function foundGuild(useMarket) {
  const checkSave = () =>
    assert(readVillageSave(JSON.stringify(state), d), `Invalid save at month ${state.city.time}`);
  const rng = () => 0.25,
    state = newWorld(d, rng);
  function restOfLife() {
    if (!state.life.ended) {
      assert(start(d, state, 'rest.home'));
      advance(d, state, 1000, rng);
    }
    assert(state.life.ended);
    checkSave();
    assert(beginLife(d, state, rng));
  }
  const train = (id, attr, target) => {
    if (attributeLevel(state.life.xp[attr]) >= target) return;
    assert(start(d, state, id));
    while (attributeLevel(state.life.xp[attr]) < target && !state.life.ended) {
      const rate = quote(d, state, id).xp[attr];
      advance(d, state, (threshold(target) - state.life.xp[attr]) / rate, rng);
    }
    assert(!state.life.ended, id);
    state.active = null;
  };
  const prepare = (strength, agility, endurance) => {
    train('train.str', 'STR', strength);
    train('train.dex', 'DEX', agility);
    train('train.run', 'END', endurance);
  };
  function work(id, n = 1, prep = [6, 6, 6]) {
    const mode = Object.keys(d.activities[id].modes)[0];
    for (let guard = 0; (state.city.levels[id] ?? 0) < n && guard < 130; guard++) {
      if (state.life.age >= lifeEstimate(d, state) - 5) restOfLife();
      prepare(...prep);
      const plan = quote(d, state, id, mode);
      assert(!plan.reason, id + ' ' + plan.reason);
      if (plan.months > lifeEstimate(d, state) - state.life.age - 1) {
        restOfLife();
        prepare(...prep);
      }
      assert(start(d, state, id, mode), id);
      advance(d, state, Math.max(1, quote(d, state, id, mode).months) + 0.01, rng);
      checkSave();
      if (state.life.ended) assert(beginLife(d, state, rng));
    }
    assert((state.city.levels[id] ?? 0) >= n, id + ' failed at life ' + state.life.number);
  }
  function fill(zone, n, prep) {
    work('farm.' + zone, n, prep);
    work('housing.' + zone, n, prep);
  }
  work('home', 1);
  work('training', 2);
  work('workshop', 1);
  fill('village', 12, [5, 5, 5]);
  work('plateau');
  work('home', 3);
  work('training', 4);
  work('workshop', 2);
  fill('plateau', 12, [8, 8, 7]);
  work('quarry');
  restOfLife();
  prepare(15, 14, 10);
  if (useMarket) {
    work('market');
    restOfLife();
    prepare(15, 14, 10);
  }
  assert(encounter(d, state, 'guard'));
  while (state.life.combat) attack(d, state, rng);
  assert(state.city.unlocks.includes('quarry.secured'));
  while (state.life.recovery) advance(d, state, 1, rng);
  work('valley', 1, [8, 8, 7]);
  assert(state.city.unlocks.includes('foreman'));
  work('communal');
  work('home', 5);
  work('training', 6);
  work('workshop', 4);
  fill('valley', 12, [10, 10, 9]);
  work('network', 1, [10, 10, 9]);
  work('quarters', 1, [10, 10, 9]);
  work('home', 7);
  work('training', 9);
  fill('quarters', 12, [12, 12, 10]);
  work('oldroad');
  work('reception');
  work('metrozone');
  work('home', 9);
  fill('metro', 8, [12, 12, 10]);
  for (let i = 0; i < 500 && !state.city.guildAllowed; i++) {
    if (!state.active) assert(start(d, state, 'rest.home'));
    advance(d, state, 1, rng);
    if (state.life.ended) assert(beginLife(d, state, rng));
  }
  assert(state.city.guildAllowed);
  assert.equal(capacity(d, state).total, 33342);
  state.active = null;
  state.city.population = 29999;
  assert(state.city.guildAllowed);
  if (useMarket) {
    restOfLife();
    state.support.gold = 'job.trade';
    assert(start(d, state, 'recruit.carpenter', 'F'));
    advance(d, state, quote(d, state, 'recruit.carpenter', 'F').months + 1, rng);
    assert(state.life.workers.includes('carpenter'));
  }
  work('guild', 1, [12, 12, 10]);
  assert(state.city.finished);
  if (useMarket) assert(state.life.workers.includes('carpenter'));
  assert.equal(!!state.city.levels.market, useMarket);
  assert(!state.city.levels.forge);
  assert(!state.city.levels.archive && !state.life.hunt);
  console.log(
    useMarket ? 'Recruitment route' : 'Personal route',
    'reached the guild at life',
    state.life.number,
    'world month',
    state.city.time.toFixed(2),
  );
}

test('Guild through all city stages without optional branches', () => foundGuild(false));
test('Guild through all city stages with market and a recruited carpenter', () => foundGuild(true));
