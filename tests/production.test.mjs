import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocate } from '../dist/src/game/flows.js';
import { newWorld, beginLife, finishLife } from '../dist/src/game/state.js';
import { advance } from '../dist/src/game/simulation.js';
import { start, equip, setDefault } from '../dist/src/game/commands.js';
import { viewActions } from '../dist/src/game/planning.js';
import { quote } from '../dist/src/game/production.js';
import { village } from '../dist/content/village.js';
import { readVillageSave } from '../dist/src/save.js';

const from = (sources) => (material) => sources[material];
const close = (a, b) => assert(Math.abs(a - b) < 1e-8, String(a) + ' != ' + b);
test('Changing the default updates the matching support without starting a new activity', () => {
  const s = newWorld(village, () => 0.25);
  assert(start(village, s, 'home'));
  assert(!setDefault(village, s, 'rest.inn'));
  assert(!setDefault(village, s, 'train.str'));
  assert(setDefault(village, s, 'job.farm'));
  assert.deepEqual(s.support, { ...village.defaults, gold: 'job.farm' });
  assert.equal(s.active.id, 'home');
  assert(quote(village, s, 'home').parts.some((part) => part.id === 'job.farm'));
  assert.equal(readVillageSave(JSON.stringify(s), village).support.gold, 'job.farm');
});

test('costs per step conserve materials at different raw speeds', () => {
  for (const [speed, time] of [
    [4, 50],
    [8, 37.5],
  ]) {
    const plan = allocate({ use: { wood: 5 * speed } }, from({ wood: { make: { wood: 20 } } }));
    close(100 / (speed * plan.main), time);
    close(plan.supports.wood * time * 20, 500);
  }
});

test('supports cover a viable cycle and reject an unviable one', () => {
  const valid = allocate(
    { use: { gold: 20, stamina: 30 } },
    from({
      gold: { make: { gold: 60 }, use: { stamina: 30 } },
      stamina: { make: { stamina: 120 }, use: { gold: 12 } },
    }),
  );
  assert(valid);
  close(valid.main + valid.supports.gold + valid.supports.stamina, 1);
  assert.equal(
    allocate(
      { use: { gold: 1 } },
      from({
        gold: { make: { gold: 1 }, use: { stamina: 1 } },
        stamina: { make: { stamina: 1 }, use: { gold: 1 } },
      }),
    ),
    null,
  );
});

test('temporal cost shrinks with speed, and a principal producer is counted once', () => {
  const s = newWorld(village, () => 0.25);
  s.support.gold = 'job.farm';
  assert(start(village, s, 'job.manual'));
  advance(village, s, 1, () => 0.9);
  close(s.life.xp.STR, 3 * 0.8);
  close(s.city.mastery['job.manual'], 0.8);
  assert.equal(s.city.mastery['job.farm'], undefined);
  for (const [speed, wages] of [
    [4, 1250],
    [8, 625],
  ])
    close((100 / speed) * 50, wages);
});

test('retained construction progress, one tool, purchase recipe and a viable metal chain', () => {
  const s = newWorld(village, () => 0.25);
  s.city.tier = 2;
  for (const id of ['workshop', 'market', 'communal', 'forge', 'bench']) s.city.levels[id] = 4;
  s.city.unlocks.push('pass.secured');
  s.life.xp.DEX = 100;
  s.life.owned = ['axe', 'hammer'];
  assert(equip(village, s, 'axe'));
  assert(equip(village, s, 'hammer'));
  assert.equal(s.life.equipped.tool, 'hammer');
  assert.equal(quote(village, s, 'metalhammer', 'K').reason, '');
  assert.equal(quote(village, s, 'buy.metalhammer', 'F').effort, 1);
  const id = 'housing.valley';
  assert(start(village, s, id));
  advance(village, s, 1, () => 0.9);
  const progress = s.city.progress[id];
  assert.equal(start(village, s, id, 'F'), false);
  assert(start(village, s, id));
  assert.equal(s.city.progress[id], progress);
  finishLife(s);
  beginLife(village, s, () => 0.25);
  assert(!s.life.equipped.tool);
});

test('Clinic lists the missing default and becomes runnable with market herbs', () => {
  const s = newWorld(village);
  s.city.tier = 1;
  s.city.levels.market = 1;
  s.city.unlocks.push('herbalist');
  const row = () => viewActions(village, s, 'town').find((a) => a.id === 'clinic');
  assert.equal(row().reason, 'Set default · Buy herbs.');
  assert(!start(village, s, 'clinic'));
  assert.equal(s.notice, row().reason);
  assert(setDefault(village, s, 'buy.herb'));
  assert.equal(row().reason, '');
  assert(start(village, s, 'clinic'));
});
