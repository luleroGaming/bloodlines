import { monthsToTarget } from './targets.js';
import { attributeProgress, levels, context } from './state.js';
import { blocked, availableModes, isProject } from './eligibility.js';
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
  Choice,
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
  for (const resource of materials) {
    const support = state.support[resource],
      a = support && def.activities[support];
    if (a && a.output === resource && !blocked(def, state, support!, 'P', c))
      candidates[resource] = normalized(a.modes.P!(c), c);
  }
  const weights = allocate(main, candidates);
  if (!weights) return { reason: 'Check support.' };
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

// Compare remaining work at today's rates, including XP from the preparation's supports.
export function projectComparison(def: Definition, state: State, project: string, prep: Choice) {
  const action = def.activities[prep.id];
  if (!isProject(def.activities[project]) || !action) return;
  const mode = availableModes(def, state, project)[0];
  if (!mode) return;
  const now = quote(def, state, project, mode).months;
  const plan = quote(def, state, prep.id, prep.mode);
  if (now == null || !plan.xp) return;
  const life = { ...state.life, xp: { ...state.life.xp } };
  let preparation: number;
  if (action.worker && plan.months != null) {
    preparation = plan.months;
    life.workers = [...life.workers, action.worker];
  } else if (action.group === 'training' && prep.target) {
    const months = monthsToTarget(state, prep.target, plan.xp);
    if (months == null) return;
    preparation = months;
  } else return;
  for (const attr of attributes) life.xp[attr] += preparation * (plan.xp[attr] ?? 0);
  const after = quote(def, { ...state, life }, project, mode).months;
  if (after == null) return;
  return { now, preparation, after, saved: now - (preparation + after) };
}

export function activeProgress(def: Definition, state: State) {
  const active = state.active;
  if (!active) return;
  const { id, mode, target } = active;
  const plan = quote(def, state, id, mode);
  const months = target && plan.xp ? monthsToTarget(state, target, plan.xp) : plan.months;
  const bar = target
    ? attributeProgress(state, target.attribute, target.level)
    : plan.effort
      ? { max: plan.effort, value: progressOf(state, id, def.activities[id], mode) }
      : undefined;
  return { months, bar, reason: plan.reason };
}

export function canPin(
  def: Definition,
  state: State,
  id: string,
  mode: Mode,
  plan = quote(def, state, id, mode),
) {
  return isProject(def.activities[id]) && (state.pinned === id || !plan.reason);
}

export function activityDetails(def: Definition, state: State, id: string, mode: Mode) {
  const crew = workerOutput(def, state);
  const plan = quote(def, state, id, mode, crew);
  const action = def.activities[id];
  const solo =
    action.progress === 'city' && crew > 0 && plan.months != null
      ? quote(def, state, id, mode, 0).months
      : null;
  const saved = solo != null && plan.months != null ? solo - plan.months : 0;
  const output = action.output && plan.make?.[action.output];
  const yieldPerMonth = output ? output * (plan.parts?.[0].weight ?? 0) : 0;
  return {
    ...plan,
    canPin: canPin(def, state, id, mode, plan),
    saved,
    yieldPerMonth,
    progress: progressOf(state, id, action, mode),
  };
}
