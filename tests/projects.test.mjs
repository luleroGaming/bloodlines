import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newWorld, beginLife, finishLife } from '../dist/src/game/state.js';
import { advance } from '../dist/src/game/simulation.js';
import { start } from '../dist/src/game/commands.js';
import { progressOf, workerOutput, quote, projectComparison } from '../dist/src/game/planning.js';
import { viewActions } from '../dist/src/game/eligibility.js';
import { village } from '../dist/content/village.js';
import { readVillageSave } from '../dist/src/save.js';

const close = (a, b) => assert(Math.abs(a - b) < 1e-8, String(a) + ' != ' + b);
test('Pinned comparisons use remaining work and include preparation without changing the hero', () => {
  const s = newWorld(village, () => 0.25);
  s.pinned = 'home';
  s.city.progress.home = 50;
  s.life.xp.STR = 10;
  const before = JSON.stringify(s);
  const prep = { id: 'train.str', mode: 'P', target: { attribute: 'STR', level: 2 } };
  const result = projectComparison(village, s, s.pinned, prep);
  close(result.now, quote(village, s, 'home').months);
  close(result.preparation, 10 / quote(village, s, 'train.str').xp.STR);
  assert(result.saved > 0);
  const recruit = projectComparison(village, s, s.pinned, { id: 'recruit.helper', mode: 'P' });
  close(recruit.preparation, quote(village, s, 'recruit.helper', 'P').months);
  assert(recruit.after < result.now);
  assert.equal(JSON.stringify(s), before);
  assert(start(village, s, 'train.str'));
  advance(village, s, result.preparation, () => 0.25);
  close(result.after, quote(village, s, 'home').months);
  close(result.saved, result.now - result.after - result.preparation);
});

test('Payment and persuasion recruit the same Helper but train different skills', () => {
  const hire = (mode) => {
    const s = newWorld(village, () => 0.25);
    assert(start(village, s, 'recruit.helper', mode));
    advance(village, s, 100, () => 0.25);
    assert.deepEqual(s.life.workers, ['helper']);
    return s;
  };
  const paid = hire('F'),
    persuaded = hire('P');
  close(workerOutput(village, paid), workerOutput(village, persuaded));
  assert(paid.life.xp.STR > persuaded.life.xp.STR);
  assert(persuaded.life.xp.CHA > paid.life.xp.CHA);
  assert(quote(village, paid, 'home').months < quote(village, persuaded, 'home').months);
});

test('A pinned site survives reload and succession and clears on completion', () => {
  const s = newWorld(village, () => 0.25);
  s.pinned = 'spring.site';
  const loaded = readVillageSave(JSON.stringify(s), village);
  finishLife(loaded);
  assert(beginLife(village, loaded, () => 0.25));
  assert.equal(loaded.pinned, 'spring.site');
  const comparison = projectComparison(village, loaded, loaded.pinned, {
    id: 'train.run',
    mode: 'P',
    target: { attribute: 'END', level: 2 },
  });
  assert(comparison.after < comparison.now && comparison.saved < 0);
  assert(start(village, loaded, loaded.pinned, 'E'));
  advance(village, loaded, 30, () => 0.25);
  assert.equal(loaded.pinned, undefined);
  s.pinned = 'train.str';
  assert.equal(readVillageSave(JSON.stringify(s), village).pinned, undefined);
});

test('Requirement messages follow content names, levels and every unmet prerequisite', () => {
  const s = newWorld(village, () => 0.25);
  const renamed = {
    ...village,
    activities: { ...village.activities, home: { ...village.activities.home, title: 'Lodge' } },
  };
  s.city.levels.home = 1;
  assert.equal(quote(renamed, s, 'woodshed').reason, 'Requires Lodge II.');
  s.city.levels.home = 2;
  assert.equal(quote(renamed, s, 'woodshed').reason, '');
  assert.equal(quote(village, s, 'forest.deep', 'E').reason, 'Requires Clearing.');
  assert.equal(quote(village, s, 'recruit.carpenter', 'F').reason, 'Requires Woodworker.');
  assert.equal(quote(village, s, 'recruit.mason', 'F').reason, 'Requires Hill guard defeated.');
  assert.equal(quote(village, s, 'water').reason, 'Requires Clear plateau.');
  const plateau = () => quote(village, s, 'plateau').reason;
  assert.match(plateau(), /Village Farm XII, Village Housing XII/);
  s.city.levels['farm.village'] = 12;
  assert.doesNotMatch(plateau(), /Food/);
  assert.match(plateau(), /Housing/);
  for (const a of Object.values(village.activities)) {
    for (const { prerequisite: id } of a.gate ?? []) {
      if (id)
        assert(
          village.activities[id] ||
            village.residents[id] ||
            Object.values(village.encounters).some((e) => e.unlock === id),
          id,
        );
    }
  }
});

test('Capped upgrades reappear at the next tier and locked prerequisites hide downstream projects', () => {
  const s = newWorld(village, () => 0.25);
  const action = (id) => viewActions(village, s).find((row) => row.id === id);
  assert.equal(action('woodshed').reason, 'Requires Home II.');
  assert(!action('quarters'));
  s.city.levels.home = 3;
  assert(!action('home'));
  s.city.tier = 1;
  assert(action('home'));
  s.city.tier = 2;
  assert(action('network').reason);
  assert(!action('quarters'));
  s.city.levels['farm.valley'] = 12;
  s.city.levels['housing.valley'] = 12;
  s.city.levels.workshop = 4;
  assert(action('quarters').reason);
});

test('Recruitment takes time, has separate gold and Charisma paths, and lasts for the current life', () => {
  const rng = () => 0.25,
    s = newWorld(village, rng);
  const id = 'recruit.helper',
    recruitment = village.activities[id];
  assert(!start(village, s, 'recruit.laborer', 'P'));
  assert(quote(village, s, 'recruit.carpenter', 'F').reason);
  assert(start(village, s, id, 'F'));
  advance(village, s, 2, rng);
  assert(progressOf(s, id, recruitment, 'F') > 0);
  assert.equal(progressOf(s, id, recruitment, 'P'), 0);
  assert.equal(workerOutput(village, s), 0);
  s.life.xp.CHA = 120;
  assert(start(village, s, id, 'P'));
  advance(village, s, quote(village, s, id, 'P').months + 0.01, rng);
  assert.deepEqual(s.life.workers, ['helper']);
  assert.equal(progressOf(s, id, recruitment, 'F'), 0);
  assert(!viewActions(village, s).some((row) => row.id === id));
  assert(!start(village, s, id, 'F'));

  for (const project of ['home', 'training', 'guild']) {
    if (project === 'guild') {
      s.city.tier = 4;
      s.city.guildAllowed = true;
      Object.assign(s.city.levels, { communal: 1, network: 1, reception: 1, training: 4 });
    }
    for (const xp of [0, 1100]) {
      s.life.xp.STR = xp;
      const solo = quote(village, s, project, 'P', 0);
      const crew = quote(village, s, project);
      close(
        crew.speed / crew.parts[0].weight - solo.speed / solo.parts[0].weight,
        village.workers.helper.quality,
      );
      assert(crew.months < solo.months);
    }
  }
  close(quote(village, s, 'clearing', 'E').speed, quote(village, s, 'clearing', 'E', 0).speed);
  assert.deepEqual(readVillageSave(JSON.stringify(s), village).life.workers, ['helper']);
  s.life.workers.push('helper');
  assert.equal(readVillageSave(JSON.stringify(s), village), null);
  finishLife(s);
  assert.equal(workerOutput(village, s), 0);
  assert(beginLife(village, s, rng));
  assert(start(village, s, id, 'F'));
});
