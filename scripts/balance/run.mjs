import assert from 'node:assert/strict';
import { village } from '../../dist/content/village.js';
import { remainingLife } from '../../dist/src/game/state.js';
import { actionOptions } from '../../dist/src/game/targets.js';
import { player } from './player.mjs';

// Each row gives the minimum STR, DEX and END to aim for in each region.
const preparation = {
  Explorer: [
    [6, 5, 3],
    [6, 6, 4],
    [8, 8, 5],
    [8, 8, 6],
    [9, 9, 6],
  ],
  Builder: [
    [5, 5, 2],
    [5, 5, 3],
    [6, 6, 4],
    [7, 7, 5],
    [8, 8, 6],
  ],
  Focused: [
    [9, 8, 2],
    [5, 5, 3],
    [7, 7, 5],
    [6, 6, 5],
    [7, 7, 5],
  ],
};
export const strategies = Object.keys(preparation);

export function run(strategy, seed, { detail = false, definition: d = village, earlyGuard = false } = {}) {
  const { s, level, modeFor, phase, work, train, changeDefault, gear, pin, successor, fight, result } =
    player(d, strategy, seed, detail);
  const explore = strategy === 'Explorer',
    fast = strategy === 'Focused';
  function prepare() {
    if (s.life.ended) successor();
    const tier = s.city.tier;
    if ((fast || explore) && level('market')) changeDefault(level('halls') ? 'job.wholesale' : 'job.trade');
    const [str, dex, end] = preparation[strategy][tier];
    train('train.str', 'STR', str);
    train('train.dex', 'DEX', dex);
    train('train.run', 'END', end);
    if (explore && s.life.number > 1 && !s.life.ended && tier === 0 && !s.life.workers.length) {
      work('recruit.laborer', 'F');
    }
    if (explore && tier > 0 && !s.life.ended && level('workshop') && !s.life.equipped.tool) {
      gear(level('carpentry') && level('workshop') >= 2 ? 'precision' : 'hammer', !!level('market'));
    }
  }
  function build(id, to = 1) {
    let attempts = 0;
    while (level(id) < to) {
      assert(++attempts < 18, 'Stuck on ' + id + ' ' + strategy + ' ' + seed);
      prepare();
      if (s.life.ended) continue;
      const completed = level(id);
      assert(modeFor(id), id + ' is locked at ' + s.city.population + ' people in life ' + s.life.number);
      const opts = actionOptions(d, s, id, modeFor(id));
      const repeat = fast && to > completed + 1 && opts.repeat ? to : undefined;
      work(id, modeFor(id), repeat ? { repeat } : {});
    }
  }
  function fill(zone, n) {
    if (fast) {
      build('farm.' + zone, n);
      build('housing.' + zone, n);
      return;
    }
    for (let i = 1; i <= n; i++) {
      build('farm.' + zone, i);
      build('housing.' + zone, i);
    }
  }
  function secure(id) {
    const unlock = d.encounters[id].unlock;
    for (let tries = 0; !s.city.unlocks.includes(unlock); tries++) {
      assert(tries < 15, 'Failed ' + id);
      if (s.life.ended || remainingLife(d, s) < 240) successor();
      prepare();
      train('train.str', 'STR', 10);
      train('train.dex', 'DEX', 10);
      train('train.run', 'END', 7);
      if (s.life.ended) continue;
      gear('club', !!level('market'));
      if (!s.life.ended) gear('shield', !!level('market'));
      if (!s.life.ended) fight(id);
    }
  }
  function waitFor(predicate) {
    for (let i = 0; !predicate(); i++) {
      assert(i < 30, 'Population stalled ' + s.city.population);
      if (s.life.ended) successor();
      work('rest.home', 'P', {}, 12);
    }
  }
  phase();
  if (explore) {
    work('spring.site');
    work('orchard.site');
    pin('home');
    work('recruit.helper', 'F');
  }
  build('home');
  if (explore) {
    build('spring');
    build('bench');
    build('clearing');
    build('trail');
    build('forest.deep');
  }
  build('workshop');
  build('training', 2);
  if (explore) {
    prepare();
    if (!s.life.ended) fight('spar');
    build('orchard');
    changeDefault('job.farm');
    if (!s.life.ended) work('recruit.helper', 'P');
  }
  fill('village', 1);
  build('quarry');
  if (fast || earlyGuard) secure('guard');
  fill('village', 12);
  build('plateau');
  phase();
  build('training', 4);
  build('workshop', 2);
  if (!fast) build('home', 3);
  if (explore) {
    build('water');
    build('carpentry');
    build('marsh');
    build('relay');
    prepare();
    if (!s.life.ended) train('train.super.str', 'STR', 8);
  }
  fill('plateau', 5);
  if (explore || fast) {
    waitFor(() => s.city.unlocks.includes('merchant'));
    build('market');
  }
  if (explore) {
    build('inn');
    secure('beast');
    fill('plateau', 7);
    waitFor(() => s.city.unlocks.includes('herbalist'));
    build('clinic');
  }
  if (!fast && !earlyGuard) secure('guard');
  fill('plateau', 12);
  build('valley');
  phase();
  waitFor(() => s.city.unlocks.includes('foreman'));
  build('communal');
  build('workshop', 4);
  if (!fast) {
    build('home', 5);
    build('training', 6);
  }
  if (explore) {
    build('pass');
    secure('bandit');
    build('forge');
    prepare();
    if (!s.life.ended) work('recruit.carpenter', 'F');
  }
  fill('valley', 2);
  if (explore) {
    waitFor(() => s.city.unlocks.includes('scribe'));
    build('archive', 2);
    build('study');
  }
  fill('valley', 12);
  build('network');
  build('quarters');
  phase();
  if (!fast) {
    build('home', 7);
    build('training', 9);
  }
  if (explore) {
    build('sanitation');
    build('college');
    build('rampart');
  }
  fill('quarters', 2);
  if (fast || explore) {
    waitFor(() => !!modeFor('halls'));
    build('halls');
  }
  if (explore) {
    waitFor(() => !!modeFor('office'));
    build('office');
  }
  fill('quarters', 12);
  build('oldroad');
  build('reception');
  build('metrozone');
  phase();
  if (!fast) build('home', 9);
  fill('metro', 7);
  waitFor(() => s.city.guildAllowed);
  build('guild');
  phase();
  return result();
}
