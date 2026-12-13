import { levels, context } from './state.js';
import { projectTitle } from '../../content/names.js';
import type { Mode, Context, Activity, Definition, State } from './model.js';

function completionReason(state: State, id: string, a: Activity, tier: number) {
  if (a.progress === 'item' && state.life.owned.includes(a.grantsItem ?? id)) return 'Already owned.';
  if (a.worker && state.life.workers.includes(a.worker)) return 'Already hired.';
  if (isProject(a) && levels(state, id) >= (a.max?.(tier) ?? 1)) return 'At limit.';
}

export function blocked(def: Definition, state: State, id: string, mode: Mode, c = context(def, state)) {
  const a = def.activities[id];
  if (!a || !a.modes[mode]) return 'Method unavailable.';
  const completed = completionReason(state, id, a, c.tier);
  if (completed && (a.tier ?? 0) <= c.tier) return completed;
  const missing = missingRequirements(def, state, a, c, mode);
  if (missing.length) return 'Requires ' + missing.join(', ') + '.';
  return a.guild && !state.city.guildAllowed ? 'Guild approval pending.' : '';
}

// Town approval considers shared requirements. Starting work also checks the chosen method.
export function missingRequirements(def: Definition, state: State, a: Activity, c: Context, mode?: Mode) {
  const missing: string[] = [];
  if (a.guild && !state.city.guildAllowed && state.city.population < def.guildPopulation)
    missing.push(def.guildPopulation + ' people');
  if ((a.tier ?? 0) > c.tier) {
    const expansion = Object.values(def.activities).find((activity) => activity.opensTier === a.tier);
    missing.push(expansion?.title ?? 'Tier ' + a.tier);
  }
  for (const gate of [...(a.gate ?? []), ...((mode && a.modeGate?.[mode]) ?? [])]) {
    if (gate.test(c)) continue;
    if ('hint' in gate) {
      missing.push(gate.hint);
      continue;
    }
    const key = gate.prerequisite,
      required = def.activities[key];
    if (required) missing.push(projectTitle(required, gate.level ?? 1));
    else if (def.residents[key]) missing.push(def.residents[key].title);
    else {
      const encounter = Object.values(def.encounters).find((e) => e.unlock === key);
      missing.push(encounter ? encounter.title + ' defeated' : key);
    }
  }
  return missing;
}
export function availableModes(def: Definition, state: State, id: string, c = context(def, state)): Mode[] {
  const activity = def.activities[id];
  return (Object.keys(activity?.modes ?? {}) as Mode[]).filter((mode) => !blocked(def, state, id, mode, c));
}

export function isProject(activity?: Activity) {
  return activity?.progress === 'city' || activity?.progress === 'site';
}

function revealed(a: Activity, c: Context) {
  return (a.visibleFrom ?? (a.tier ?? 0) - 1) <= c.tier && (!a.reveal || a.reveal(c));
}

export function visibleActivity(def: Definition, state: State, id: string, c = context(def, state)) {
  const a = def.activities[id];
  if (!a) return false;
  if (a.guild) return true;
  if (!revealed(a, c)) return false;
  if (
    a.gate?.some((gate) => {
      const prerequisite = gate.prerequisite;
      if (!prerequisite || gate.test(c)) return false;
      const required = def.activities[prerequisite];
      if (!required) return !c.has(prerequisite);
      return !revealed(required, c) || !availableModes(def, state, prerequisite, c).length;
    })
  )
    return false;
  return !completionReason(state, id, a, c.tier);
}
export function viewActions(def: Definition, state: State, group?: Activity['group']) {
  const c = context(def, state);
  return Object.entries(def.activities)
    .filter(([id, a]) => (!group || a.group === group) && visibleActivity(def, state, id, c))
    .map(([id, a]) => {
      const mode = availableModes(def, state, id, c)[0] ?? (Object.keys(a.modes)[0] as Mode);
      return { id, group: a.group, mode, reason: blocked(def, state, id, mode, c) };
    });
}
