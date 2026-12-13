import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newWorld } from '../dist/src/game/state.js';
import { advance } from '../dist/src/game/simulation.js';
import { start, setDefault } from '../dist/src/game/commands.js';
import { activeProgress } from '../dist/src/game/planning.js';
import { quote } from '../dist/src/game/production.js';
import { encounter, attack, retreat } from '../dist/src/game/combat.js';
import { village } from '../dist/content/village.js';

test('combat uses its own clock, and a lethal hit prevents retaliation', () => {
  const s = newWorld(village, () => 0.5);
  assert(encounter(village, s, 'spar'));
  s.life.combat.hero.damage = 100;
  attack(village, s, () => 0);
  assert.equal(s.city.time, 0);
  assert.equal(s.life.combat, null);
  assert.equal(s.life.recovery, null);
});

test('combat qualification, recovery, cooldown, retirement and hunting eligibility', () => {
  const s = newWorld(village, () => 0.25);
  s.city.levels['forest.deep'] = 1;
  assert(encounter(village, s, 'boar'));
  s.life.combat.hero.damage = 12;
  attack(village, s, () => 0);
  attack(village, s, () => 0);
  attack(village, s, () => 0);
  assert(s.life.hunt);
  assert.equal(s.life.hunt.speed, 12);
  assert.equal(s.city.time, 0);
  assert(s.life.recovery);
  assert(!start(village, s, 'job.hunt'));
  advance(village, s, 0.5, () => 0.25);
  assert.equal(s.life.recovery, null);
  assert(s.city.time < 1);
  assert(!encounter(village, s, 'boar'));
  assert(start(village, s, 'rest.home'));
  advance(village, s, 1, () => 0.25);
  assert(encounter(village, s, 'boar'));
  retreat(village, s);
  assert(!s.life.hunt);
  assert(!start(village, s, 'job.hunt'));
  assert(!s.active);
  assert.match(s.notice, /boar victory/);
  assert(!setDefault(village, s, 'job.hunt'));
  assert.notEqual(s.support.gold, 'job.hunt');
});

test('Lethal defeat ends the life while a sparring knockout leads to recovery', () => {
  for (const id of ['spar', 'boar']) {
    const s = newWorld(village, () => 0.25);
    s.city.levels['forest.deep'] = 1;
    assert(encounter(village, s, id));
    while (s.life.combat) attack(village, s, () => (s.life.combat.turn === 'hero' ? 1 : 0));
    assert.equal(s.life.ended, id === 'boar');
    assert.equal(!!s.life.recovery, id === 'spar');
  }
});

test('An injured boar victory gives lower net gold than a clean victory', () => {
  function income(injured) {
    const s = newWorld(village, () => 0.25);
    s.city.levels['forest.deep'] = 1;
    assert(encounter(village, s, 'boar'));
    s.life.combat.hero.damage = injured ? 5 : 20;
    while (s.life.combat) attack(village, s, () => 0);
    if (s.life.recovery) advance(village, s, 12, () => 0.25);
    assert.equal(s.life.recovery, null);
    const incomeFor = (id) => {
      const plan = quote(village, s, id);
      return plan.make.gold * plan.parts.find((part) => part.id === id).weight;
    };
    return { hunt: incomeFor('job.hunt'), manual: incomeFor('job.manual') };
  }
  const clean = income(false),
    injured = income(true);
  assert(clean.hunt > clean.manual);
  assert(injured.hunt < injured.manual);
});

test('Injury cannot strand a hero whose inn bill relies on hunting', () => {
  const s = newWorld(village, () => 0.25);
  s.city.levels.inn = 1;
  s.city.levels['forest.deep'] = 1;
  assert(encounter(village, s, 'boar'));
  s.life.combat.hero.damage = 20;
  attack(village, s, () => 0);
  assert(setDefault(village, s, 'job.hunt'));
  assert(setDefault(village, s, 'rest.inn'));
  assert(encounter(village, s, 'spar'));
  attack(village, s, () => 1);
  attack(village, s, () => 0);
  retreat(village, s);
  assert(s.life.recovery);
  assert.match(quote(village, s, 'rest.inn').reason, /Manual labor/);
  const eta = activeProgress(village, s).months;
  assert(eta > 0);
  assert(Math.abs(advance(village, s, 10, () => 0.25) - eta) < 1e-8);
  assert.equal(s.life.recovery, null);
  assert.equal(s.support.stamina, 'rest.inn');
  assert.equal(s.support.gold, 'job.hunt');
  assert.equal(quote(village, s, 'rest.inn').reason, '');
});
