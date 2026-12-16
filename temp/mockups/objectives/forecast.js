// Translate shared game forecasts to the historical mockup's display model.
import { village as game } from '../../../content/village.js';
import { forecastPlan, nextEducationStep, reachImprovement } from '../../../src/game/plan-forecast.js';
import { availableModes } from '../../../src/game/eligibility.js';

function orders(state, ids) {
  return ids.map((id) => ({
    id, mode: availableModes(game, state, id)[0] ?? Object.keys(game.activities[id].modes)[0],
  }));
}

function display(reach, ids) {
  if (!reach) return { unavailable: true };
  return {
    ...reach,
    index: reach.completed,
    id: ids[reach.completed],
    months: reach.total,
  };
}

export function projectQueue(state, ids, prep) {
  return display(forecastPlan(game, state, orders(state, ids), prep), ids);
}

export function advantage(before, after) {
  if (after.unavailable) return;
  return reachImprovement(before, after);
}

export function prepare(state, ids) {
  if (!ids.length) return {};
  const plan = orders(state, ids);
  const baseline = display(forecastPlan(game, state, plan), ids);
  const next = nextEducationStep(game, state, plan);
  return { baseline, drill: next && { choice: next.choice, after: display(next.reach, ids) } };
}
