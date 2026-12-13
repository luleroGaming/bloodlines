import { eps, recordNotice, context, stopActivity, finishLife } from './state.js';
import { refreshGuild } from './town.js';
import { factor } from '../../content/progression.js';
import type { Definition, Fighter, Combat, State } from './model.js';

export function heroFighter(def: Definition, state: State): Fighter {
  const c = context(def, state);
  const hp = 16 + 2 * c.attr('END');
  const equipment = (slot: 'weapon' | 'armor') =>
    def.activities[state.life.equipped[slot] ?? '']?.equipment?.amount ?? 0;
  return {
    hp,
    max: hp,
    damage: Math.floor(2 + 0.6 * c.attr('STR')) + equipment('weapon'),
    accuracy: Math.min(0.95, Math.max(0.05, 0.15 + 0.055 * c.attr('DEX'))),
    armor: equipment('armor'),
  };
}
export function encounterStatus(def: Definition, state: State, id: string) {
  const e = def.encounters[id],
    c = context(def, state);
  if (
    !e ||
    state.city.finished ||
    state.life.ended ||
    state.life.combat ||
    (e.site && !c.has(e.site)) ||
    (e.unlock && c.has(e.unlock))
  )
    return;
  const cooldown = Math.max(0, (state.life.cooldown[id] ?? 0) - state.city.time);
  return { cooldown, available: !state.life.recovery && cooldown <= eps };
}
export function encounter(def: Definition, state: State, id: string) {
  if (!encounterStatus(def, state, id)?.available) {
    recordNotice(state, 'Fight unavailable.');
    return false;
  }
  const e = def.encounters[id];
  state.life.combat = {
    id,
    hero: heroFighter(def, state),
    enemy: { hp: e.hp, max: e.hp, damage: e.damage, accuracy: e.accuracy, armor: e.armor },
    turn: 'hero',
    rounds: 0,
    events: [],
  };
  stopActivity(state);
  return true;
}
function resolveCombat(def: Definition, state: State, combat: Combat, won: boolean) {
  const e = def.encounters[combat.id],
    c = context(def, state),
    lost = combat.hero.max - combat.hero.hp;
  state.life.combat = null;
  if (won && e.unlock) state.city.unlocks.push(e.unlock);
  else state.life.cooldown[combat.id] = state.city.time + 1;
  if (e.hunt)
    state.life.hunt = won
      ? { speed: 60 / (3 + combat.rounds), recovery: lost, effort: 12 / factor(c.attr('END')) }
      : null;
  if (!won && combat.hero.hp === 0 && e.lethal) {
    finishLife(state, 'Killed by ' + e.title + '.');
    return;
  }
  if (lost > 0) {
    const relief = def.recoveryFactor(c);
    state.life.recovery = {
      remaining: lost * relief,
      until: state.city.time + (combat.hero.hp === 0 ? 24 : lost / combat.hero.max >= 0.75 ? 6 : 0) * relief,
    };
  }
  recordNotice(
    state,
    (won ? 'Win · ' : combat.hero.hp === 0 ? 'Knocked out · ' : 'Fled · ') +
      e.title +
      '.' +
      (lost > 0 ? ' Need rest.' : ''),
  );
  refreshGuild(def, state);
}
export function retreat(def: Definition, state: State) {
  const combat = state.life.combat;
  if (combat) resolveCombat(def, state, combat, false);
}
export function attack(def: Definition, state: State, rng = Math.random) {
  const combat = state.life.combat;
  if (!combat) return;
  const hero = combat.turn === 'hero';
  const from: Fighter = hero ? combat.hero : combat.enemy,
    to: Fighter = hero ? combat.enemy : combat.hero;
  if (hero) combat.rounds++;
  const damage = rng() < from.accuracy ? Math.max(1, from.damage - to.armor) : 0;
  to.hp = Math.max(0, to.hp - damage);
  combat.events.push((hero ? 'Hero' : 'Foe') + (damage ? ' hits for ' + damage + ' damage.' : ' misses.'));
  if (combat.events.length > 12) combat.events.shift();
  if (!to.hp) resolveCombat(def, state, combat, hero);
  else combat.turn = hero ? 'enemy' : 'hero';
}
