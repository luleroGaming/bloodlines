import { isPinnable } from './eligibility.js';
import type { Definition, ProjectOrder, State } from './model.js';
import { quote } from './production.js';
import { validGoal } from './targets.js';

export function projectOrderValid(def: Definition, order: ProjectOrder) {
  const activity = def.activities[order?.id];
  return isPinnable(activity) && Object.hasOwn(activity.modes, order.mode) &&
    (order.repeat === undefined || (activity.max && Number.isSafeInteger(order.repeat) && order.repeat > 0));
}

export function addToPlan(def: Definition, state: State, order: ProjectOrder) {
  if (!projectOrderValid(def, order) || !validGoal(def, state, order) || quote(def, state, order.id, order.mode).reason)
    return false;
  const plan = state.plan ??= [];
  const index = plan.findIndex((entry) => entry.id === order.id);
  if (index >= 0) plan[index] = order;
  else plan.push(order);
  return true;
}

export function moveInPlan(state: State, index: number, offset: -1 | 1) {
  const plan = state.plan;
  const other = index + offset;
  if (!plan?.[index] || !plan[other]) return;
  [plan[index], plan[other]] = [plan[other], plan[index]];
}

export function removeFromPlan(state: State, id: string) {
  if (state.plan) state.plan = state.plan.filter((entry) => entry.id !== id);
}
