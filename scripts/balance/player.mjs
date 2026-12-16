// Play the real release through public commands. Never grant XP, resources or unlocks.
import assert from 'node:assert/strict';
import { stages, projectTitle } from '../../dist/content/names.js';
import { attackMs, monthMs } from '../../dist/content/village.js';
import { newWorld, levels, attributeLevel, beginLife, stopActivity } from '../../dist/src/game/state.js';
import { advance } from '../../dist/src/game/simulation.js';
import { start, equip, setDefault } from '../../dist/src/game/commands.js';
import { addToPlan } from '../../dist/src/game/plan.js';
import { encounter, attack } from '../../dist/src/game/combat.js';
import { actionOptions } from '../../dist/src/game/targets.js';
import { isProject, availableModes } from '../../dist/src/game/eligibility.js';
import { createTimeline } from './timeline.mjs';

export const seeds = Array.from({ length: 11 }, (_, i) => 101 + i);
// Mulberry32 mixes neighboring seeds before the first lifespan draw.
export function random(seed) {
  let x = seed;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function player(d, strategy, seed, detail) {
  const rng = random(seed),
    s = newWorld(d, rng);
  let turns = 0,
    commands = 0,
    starts = 0,
    losses = 0;
  const seconds = () => (s.city.time * monthMs + turns * attackMs) / 1000;
  const timeline = detail ? createTimeline(d, s, seconds, () => commands) : null;
  const totals = {},
    phases = [],
    encounters = {};
  const level = (id) => levels(s, id);
  const stat = (a) => attributeLevel(s.life.xp[a]);
  const modeFor = (id) => availableModes(d, s, id)[0];
  const mark = (kind, id, label) => timeline?.mark(kind, id, label);
  const phase = () =>
    phases.push({
      name: s.city.finished ? 'Guild' : stages[s.city.tier],
      time: seconds(),
      life: s.life.number,
      pop: s.city.population,
      commands,
    });
  function tick(limit = 2000) {
    // Split detailed traces only at the same calendar boundaries used by advance.
    while (limit > 1e-8 && (s.active || s.life.recovery)) {
      const dt = detail ? Math.min(limit, s.city.month + 1 - s.city.time) : limit;
      const used = advance(d, s, dt, rng);
      timeline?.observe();
      if (!s.active && !s.life.recovery) break;
      assert(used > 0, 'Stalled at ' + s.notice);
      limit -= used;
    }
  }
  function work(id, mode = modeFor(id), options = {}, limit = 2000) {
    const before = level(id);
    const a = d.activities[id],
      time = seconds();
    assert(
      mode && start(d, s, id, mode, options),
      strategy + ' ' + seed + ' ' + s.life.number + ' ' + id + ' ' + s.notice,
    );
    commands++;
    starts++;
    timeline?.start(id, mode, options);
    const category = a.capacity ? 'Capacity' : a.group;
    tick(limit);
    if (s.active) {
      stopActivity(s);
      commands++;
      mark('First', 'stop', 'Stop an activity');
    }
    if (s.life.ended && isProject(a) && level(id) === before) losses++;
    totals[category] = (totals[category] ?? 0) + seconds() - time;
    if (!s.life.ended) timeline?.finish(id, mode);
    return !s.life.ended;
  }
  function train(id, attribute, to) {
    while (!s.life.ended && stat(attribute) < to) {
      const opts = actionOptions(d, s, id, 'P');
      const level = opts.custom ? to : stat(attribute) + 1;
      work(id, 'P', { target: { attribute, level } });
    }
  }
  function changeDefault(id) {
    const key = d.activities[id].output;
    if (s.support[key] === id) return;
    assert(setDefault(d, s, id));
    commands++;
    mark('Default', id, d.activities[id].title);
    timeline?.observe();
  }
  function gear(id, buy = false) {
    if (!s.life.owned.includes(id) && !work(buy ? 'buy.' + id : id)) return;
    if (Object.values(s.life.equipped).includes(id)) return;
    assert(equip(d, s, id));
    commands++;
    mark('Equip', id, d.activities[id].title);
    timeline?.observe();
  }
  function successor() {
    assert(s.life.number < 180, 'Run limit ' + strategy + ' ' + seed + ' ' + JSON.stringify(s.city.levels));
    if (!s.life.ended) work('rest.home');
    assert(beginLife(d, s, rng));
    commands++;
    mark('First', 'successor', 'Start a successor');
    timeline?.observe();
  }
  function fight(id) {
    const battle = d.encounters[id];
    assert(encounter(d, s, id), id + ' unavailable');
    commands++;
    mark('Fight', id, battle.title);
    encounters[id] = (encounters[id] ?? 0) + 1;
    const combat = s.life.combat;
    while (s.life.combat) {
      attack(d, s, rng);
      turns++;
    }
    if (combat.enemy.hp === 0) mark('Win', id, battle.title);
    if (s.life.ended) mark('First', 'defeat', 'Lethal defeat');
    timeline?.observe();
    if (s.life.recovery) {
      mark('First', 'recovery', 'Injury recovery');
      const before = seconds();
      tick();
      totals.Recovery = (totals.Recovery ?? 0) + seconds() - before;
      if (!s.life.ended) mark('First', 'healed', 'Finish healing');
    }
  }
  function pin(id) {
    const mode = modeFor(id);
    assert(addToPlan(d, s, { id, mode }));
    commands++;
    mark('Pin', id, projectTitle(d.activities[id], level(id) + 1));
  }
  function result() {
    assert(s.city.finished);
    return {
      strategy,
      seed,
      time: seconds(),
      months: s.city.time,
      life: s.life.number,
      commands,
      starts,
      turns,
      losses,
      totals,
      encounters,
      phases,
      events: timeline?.events,
    };
  }
  timeline?.observe();
  return { s, level, modeFor, phase, work, train, changeDefault, gear, pin, successor, fight, result };
}
