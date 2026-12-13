import { initialTown, lifeVariation, retainedWork, startingAge, xpScale } from '../../content/progression.js';
import { saveVersion } from './model.js';
import type { Attribute, Context, Definition, Life, State } from './model.js';

export const eps = 1e-8;
export const threshold = (level: number) => xpScale * level * (level - 1);
export const attributeLevel = (xp: number) => Math.floor((1 + Math.sqrt(1 + (4 * (xp + eps)) / xpScale)) / 2);
export const deathAge = (def: Definition, state: State) =>
  startingAge + (lifeEstimate(def, state) - startingAge) * state.life.modifier;
export const levels = (state: State, id: string) => state.city.levels[id] ?? 0;

function newLife(number: number, rng: () => number): Life {
  let modifier = 1;
  for (let attempt = 0; attempt < 16; attempt++) {
    const sample =
      1 +
      lifeVariation.sigma *
        Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, rng()))) *
        Math.cos(2 * Math.PI * rng());
    if (sample >= lifeVariation.min && sample <= lifeVariation.max) {
      modifier = sample;
      break;
    }
  }
  return {
    number,
    age: startingAge,
    modifier,
    xp: { STR: 0, DEX: 0, END: 0, INT: 0, CHA: 0 },
    owned: [],
    workers: [],
    equipped: {},
    touched: [],
    progress: {},
    cooldown: {},
    hunt: null,
    combat: null,
    recovery: null,
    ended: false,
  };
}
export function recordNotice(state: State, message: string, project?: string) {
  state.notice = message;
  (state.life.log ??= []).push({ age: state.life.age, message, ...(project ? { project } : {}) });
}
export function finishedThisLife(state: State) {
  const completed = new Map<string, number>();
  for (const { project } of state.life.log ?? []) {
    if (project) completed.set(project, levels(state, project));
  }
  return completed;
}
export function newWorld(def: Definition, rng = Math.random): State {
  return {
    version: saveVersion,
    city: {
      time: 0,
      month: 0,
      population: initialTown.population,
      tier: 0,
      levels: {},
      progress: {},
      unlocks: [],
      eligible: {},
      arrivals: 0,
      mastery: {},
      guildAllowed: false,
      finished: false,
    },
    life: newLife(1, rng),
    support: { ...def.defaults },
    active: null,
    notice: '',
  };
}
export function context(def: Definition, state: State): Context {
  const has = (id: string) => levels(state, id) > 0 || state.city.unlocks.includes(id);
  return {
    level: (id) => levels(state, id),
    has,
    population: state.city.population,
    tier: state.city.tier,
    attr: (id) => attributeLevel(state.life.xp[id]),
    hunt: state.life.recovery ? null : state.life.hunt,
    get fields() {
      return Object.entries(state.city.levels).reduce(
        (sum, [id, n]) => sum + (def.activities[id]?.capacity?.kind === 'food' ? n : 0),
        0,
      );
    },
    quality: (id) =>
      (def.resources[id] ?? []).reduce((sum, node) => sum + (!node.id || has(node.id) ? node.quality : 0), 0),
    tool: (effect) => {
      for (const id of Object.values(state.life.equipped)) {
        const item = def.activities[id]?.equipment;
        if (item && (typeof item.effect === 'string' ? item.effect === effect : item.effect.includes(effect)))
          return item.amount;
      }
      return 1;
    },
  };
}
export function capacity(def: Definition, state: State) {
  let housing = initialTown.capacity,
    food = initialTown.capacity;
  for (const [id, a] of Object.entries(def.activities)) {
    if (a.capacity?.kind === 'housing') housing += a.capacity.amount * levels(state, id);
    if (a.capacity?.kind === 'food') food += a.capacity.amount * levels(state, id);
  }
  return { housing, food, total: Math.min(housing, food) };
}
export function lifespanBreakdown(def: Definition, state: State) {
  const c = context(def, state);
  const base = startingAge + 12 * def.lifespan.baseYears;
  const bonuses = Object.entries(def.lifespan.bonuses)
    .map(([id, years]) => ({ id, months: 12 * years(c) }))
    .filter((b) => b.months !== 0);
  return { base, bonuses, total: bonuses.reduce((sum, b) => sum + b.months, base) };
}
export const lifeEstimate = (def: Definition, state: State) => lifespanBreakdown(def, state).total;
export const mastery = (state: State, id: string) => state.city.mastery[id] ?? 0;

export function stopActivity(state: State) {
  state.active = null;
}

export function beginLife(def: Definition, state: State, rng = Math.random) {
  if (!state.life.ended || state.city.finished) return false;
  state.life = newLife(state.life.number + 1, rng);
  state.support = { ...def.defaults };
  state.notice = '';
  return true;
}
export function finishLife(state: State, message = 'Life over.') {
  for (const id of state.life.touched) if (state.city.progress[id]) state.city.progress[id] *= retainedWork;
  state.life.touched = [];
  state.life.workers = [];
  state.life.ended = true;
  state.life.combat = null;
  state.life.recovery = null;
  stopActivity(state);
  recordNotice(state, message);
}

export function attributeProgress(state: State, attr: Attribute, target?: number) {
  const xp = state.life.xp[attr],
    level = attributeLevel(xp),
    base = threshold(level);
  return { level, value: Math.max(0, xp - base), max: threshold(target ?? level + 1) - base };
}

export const nextLevel = (state: State, attr: Attribute) => attributeLevel(state.life.xp[attr]) + 1;
export const remainingLife = (def: Definition, state: State) => lifeEstimate(def, state) - state.life.age;

export function nextProjectLevel(def: Definition, state: State, id: string) {
  const next = levels(state, id) + 1;
  return Math.min(next, def.activities[id].max?.(state.city.tier) ?? next);
}
