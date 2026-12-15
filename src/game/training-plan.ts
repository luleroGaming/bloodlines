import { start } from './commands.js';
import { availableModes } from './eligibility.js';
import type { Choice, Definition, State } from './model.js';
import { advance } from './simulation.js';
import { attributeLevel, eps, nextLevel, remainingLife } from './state.js';
import { actionOptions, validGoal } from './targets.js';
import { quote } from './production.js';

export function pinnedWork(def: Definition, state: State) {
  const id = state.pinned;
  if (!id || state.life.ended || state.life.combat || state.life.recovery || state.city.finished) return;
  for (const mode of availableModes(def, state, id)) {
    const plan = quote(def, state, id, mode);
    if (!plan.reason) {
      const choice = { id, mode, repeat: state.pinnedRepeat };
      return { id, mode, months: plan.months, repeat: validGoal(def, state, choice) ? choice.repeat : undefined };
    }
  }
}

function forecast(def: Definition, state: State, choice: Choice, limit: number) {
  const copy: State = JSON.parse(JSON.stringify(state));
  delete copy.pinnedRepeat;
  if (limit <= eps || !start(def, copy, choice.id, choice.mode, choice)) return;
  const months = advance(def, copy, limit, undefined, true);
  const target = choice.target;
  const finished = target
    ? attributeLevel(copy.life.xp[target.attribute]) >= target.level
    : copy.pinned !== state.pinned;
  if (finished) return { state: copy, months };
}

function drills(def: Definition, state: State, limit: number) {
  return Object.entries(def.activities).flatMap(([id, activity]) => {
    if (activity.group !== 'training') return [];
    return availableModes(def, state, id).flatMap((mode) =>
      actionOptions(def, state, id, mode).targets.flatMap((attribute) => {
        const choice = { id, mode, target: { attribute, level: nextLevel(state, attribute) } };
        const result = forecast(def, state, choice, limit);
        return result ? [{ ...result, choice }] : [];
      }),
    );
  });
}

export function pinnedTrainingPlan(def: Definition, state: State) {
  const work = pinnedWork(def, state);
  if (!work) return;
  const { id, mode } = work;
  const goal = { id, mode };
  const limit = remainingLife(def, state);
  if (limit <= eps) return;
  // Training must fit this life. Compare completion ages even when the pinned
  // work itself is still likely to run past it.
  const window = limit * 2;
  const direct = forecast(def, state, goal, window)?.months;
  let best = direct ?? window;
  let plan: { choice: Choice; preparation: number; total: number; direct?: number } | undefined;
  for (const step of drills(def, state, limit)) {
    const work = forecast(def, step.state, goal, best - step.months);
    if (!work || step.months + work.months >= best - eps) continue;
    best = step.months + work.months;
    plan = { choice: step.choice, preparation: step.months, total: best, direct };
  }
  return plan;
}
