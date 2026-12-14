import { start } from './commands.js';
import { availableModes } from './eligibility.js';
import type { Choice, Definition, State } from './model.js';
import { advance } from './simulation.js';
import { attributeLevel, eps, nextLevel, remainingLife } from './state.js';
import { actionOptions } from './targets.js';

function forecast(def: Definition, state: State, choice: Choice, limit: number) {
  const copy: State = JSON.parse(JSON.stringify(state));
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
  const id = state.pinned;
  if (!id || state.life.ended || state.life.combat || state.life.recovery || state.city.finished) return;
  const mode = availableModes(def, state, id)[0];
  if (!mode) return;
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
