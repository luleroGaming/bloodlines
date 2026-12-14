import { monthsToTarget } from './targets.js';
import { attributeProgress, context } from './state.js';
import { availableModes, isPinnable, visibleActivity } from './eligibility.js';
import { quote, workerOutput, progressOf, recoveryPlan } from './production.js';
import type { Activity, Mode, Definition, Choice, State } from './model.js';
import { attributes } from './model.js';

// List the same production constraints that the detail panel and Start enforce.
export function viewActions(def: Definition, state: State, group?: Activity['group']) {
  const c = context(def, state);
  return Object.entries(def.activities)
    .filter(([id, a]) => (!group || a.group === group) && visibleActivity(def, state, id, c))
    .map(([id, a]) => {
      const methods = (Object.keys(a.modes) as Mode[]).map((mode) => ({
        id,
        group: a.group,
        mode,
        reason: quote(def, state, id, mode).reason,
      }));
      return methods.find((method) => !method.reason) ?? methods[0];
    });
}

// Compare remaining work at today's rates, including XP from the preparation's supports.
export function projectComparison(def: Definition, state: State, project: string, prep: Choice) {
  const action = def.activities[prep.id];
  if (!isPinnable(def.activities[project]) || !action) return;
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
  const recovery = state.life.recovery;
  if (recovery) {
    const plan = recoveryPlan(def, state);
    const rest = recovery.remaining && plan.net ? recovery.remaining / plan.net : 0;
    return { months: Math.max(rest, recovery.until - state.city.time), bar: undefined, reason: plan.reason };
  }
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
  return isPinnable(def.activities[id]) && (state.pinned === id || !plan.reason);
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
