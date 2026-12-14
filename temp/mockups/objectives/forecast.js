// A fixed plan, played immediately in order. Never predict the hidden lifespan roll.
// Forecast mode skips demographics and random outcomes but still earns real XP and bonuses.
import { village as game } from '../../../content/village.js';
import { advance } from '../../../src/game/simulation.js';
import { eps, remainingLife, stopActivity } from '../../../src/game/state.js';
import { start } from '../../../src/game/commands.js';
import { activeProgress } from '../../../src/game/planning.js';
import { availableModes } from '../../../src/game/eligibility.js';
import { actionOptions, activityChoice } from '../../../src/game/targets.js';

export function projectQueue(state, ids, prep) {
  const copy = structuredClone(state);
  stopActivity(copy);
  const elapsed = () => copy.city.time - state.city.time;
  function run(choice) {
    const { id, mode, target } = choice;
    if (!start(game, copy, id, mode, target ? { target } : {})) return false;
    // Re-read the budget before each step. A finished Home can extend it.
    advance(game, copy, Math.max(0, remainingLife(game, copy)), undefined, true);
    return !copy.active;
  }
  if (prep && !run(prep)) return { unavailable: true };
  for (const [index, id] of ids.entries()) {
    const mode = availableModes(game, copy, id)[0];
    if (!mode) return { blocked: id };
    if (!run({ id, mode })) {
      const bar = activeProgress(game, copy)?.bar;
      if (!bar) return { blocked: id };
      return { index, id, fraction: bar.value / bar.max };
    }
  }
  return { index: ids.length, months: elapsed() };
}

// Compare the same ordered work. Partial progress is comparable only on the same step.
export function advantage(before, after) {
  if (before.blocked || after.blocked || after.unavailable) return;
  if (before.index !== after.index) return after.index - before.index;
  if (before.months !== undefined) return before.months - after.months;
  return after.fraction - before.fraction;
}

export function prepare(state, ids) {
  if (!ids.length) return {};
  const baseline = projectQueue(state, ids);
  let best = baseline,
    drill;
  for (const [id, a] of Object.entries(game.activities)) {
    if (a.group !== 'training') continue;
    for (const mode of availableModes(game, state, id)) {
      for (const attribute of actionOptions(game, state, id, mode).targets) {
        const choice = activityChoice(game, state, id, mode, attribute);
        const after = projectQueue(state, ids, choice);
        if (advantage(best, after) > eps) {
          best = after;
          drill = { choice, after };
        }
      }
    }
  }
  return { baseline, drill };
}
