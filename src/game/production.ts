import { materialNames } from '../../content/names.js';
import { eps, levels, context } from './state.js';
import { blocked } from './eligibility.js';
import { factor } from '../../content/progression.js';
import { allocate } from './flows.js';
import { attributes, materials } from './model.js';
import type {
  Attribute,
  Material,
  Rates,
  Mode,
  Profile,
  Context,
  Activity,
  Definition,
  State,
} from './model.js';

export function progressSlot(state: State, id: string, a: Activity, mode: Mode) {
  const progress = a.progress === 'city' ? state.city.progress : state.life.progress;
  const key = a.progress === 'recruitment' ? id + '.' + mode : id;
  return { progress, key };
}
export function progressOf(state: State, id: string, a: Activity, mode: Mode) {
  const { progress, key } = progressSlot(state, id, a, mode);
  return progress[key] ?? 0;
}
export function workerOutput(def: Definition, state: State) {
  return state.life.workers.reduce((sum, id) => sum + def.workers[id].quality, 0);
}
const effortFor = (state: State, id: string, a: Activity) => a.effort?.(levels(state, id) + 1);

export function productionAttributes(def: Definition, state: State, id: string, mode: Mode): Attribute[] {
  const c = context(def, state),
    activity = def.activities[id];
  const profile = activity?.modes[mode];
  if (!profile || blocked(def, state, id, mode, c)) return [];
  const base = profile(c);
  const output = activity.output;
  return attributes.filter((attribute) => {
    const improved = profile({ ...c, attr: (key) => c.attr(key) + (key === attribute ? 1 : 0) });
    return (
      (improved.speed ?? 0) > (base.speed ?? 0) ||
      (output !== undefined && (improved.make?.[output] ?? 0) > (base.make?.[output] ?? 0))
    );
  });
}

function normalized(raw: Profile, c: Context) {
  const use: Rates = { ...raw.use },
    make: Rates = { ...raw.make };
  if (use.stamina) use.stamina /= factor(c.attr('END'));
  for (const id of materials) {
    if (raw.perStep?.[id]) use[id] = (use[id] ?? 0) + (raw.speed ?? 0) * raw.perStep[id]!;
    if (raw.makePerStep?.[id]) make[id] = (make[id] ?? 0) + (raw.speed ?? 0) * raw.makePerStep[id]!;
  }
  return { ...raw, use, make };
}
export function quote(
  def: Definition,
  state: State,
  id: string,
  mode: Mode = 'P',
  crew = workerOutput(def, state),
) {
  const c = context(def, state),
    action = def.activities[id];
  const reason = blocked(def, state, id, mode, c);
  if (reason) return { reason };
  const profile = action.modes[mode]!(c);
  const main = normalized(
    action.progress === 'city' && profile.speed !== undefined
      ? { ...profile, speed: profile.speed + crew }
      : profile,
    c,
  );
  const candidates: Partial<Record<Material, Profile>> = {};
  let missing: Material | undefined;
  const weights = allocate(main, (resource) => {
    const support = state.support[resource];
    if (!support || def.activities[support]?.output !== resource || blocked(def, state, support, 'P', c)) {
      missing = resource;
      return;
    }
    const candidate = normalized(def.activities[support].modes.P!(c), c);
    candidates[resource] = candidate;
    return candidate;
  });
  if (!weights) return { reason: supportReason(def, state, c, missing) };
  const xp: Partial<Record<Attribute, number>> = {};
  const parts = [{ id, weight: weights.main }];
  let net = 0;
  for (const resource of materials) {
    const weight = weights.supports[resource];
    if (weight) parts.push({ id: state.support[resource]!, weight });
  }
  for (const part of parts) {
    const profile = part.id === id ? main : candidates[def.activities[part.id].output!]!;
    net += ((profile.make?.stamina ?? 0) - (profile.use?.stamina ?? 0)) * part.weight;
    for (const attr of attributes) xp[attr] = (xp[attr] ?? 0) + (profile.xp?.[attr] ?? 0) * part.weight;
  }
  const effort = effortFor(state, id, action);
  const speed = (main.speed ?? 0) * weights.main;
  const outstandingGold =
    action.worker && profile.perStep?.gold && effort
      ? profile.perStep.gold * Math.max(0, effort - progressOf(state, id, action, mode))
      : undefined;
  return {
    reason: '',
    parts,
    xp,
    speed,
    effort,
    outstandingGold,
    months: effort === undefined ? null : Math.max(0, effort - progressOf(state, id, action, mode)) / speed,
    net,
    make: main.make,
  };
}

function supportReason(def: Definition, state: State, c: Context, missing?: Material) {
  if (!missing) return 'Defaults cannot cover costs.';
  const alternative = Object.entries(def.activities).find(
    ([id, a]) => a.output === missing && !blocked(def, state, id, 'P', c),
  );
  if (alternative) return 'Set default · ' + alternative[1].title + '.';
  const id = state.support[missing];
  return materialNames[missing] + ' · ' + (id ? blocked(def, state, id, 'P', c) : 'No source.');
}

// Healing must progress even when the selected income source requires a healthy hero.
export function recoveryPlan(def: Definition, state: State) {
  const source = state.support.stamina;
  const plan = source && quote(def, state, source);
  if (plan && (plan.net ?? 0) > eps) return plan;
  return quote(def, state, def.defaults.stamina!);
}
