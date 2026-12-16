import { isPinnable } from './eligibility.js';
import { quote } from './production.js';
import { validGoal } from './targets.js';
export function projectOrderValid(def, order) {
    const activity = def.activities[order?.id];
    return isPinnable(activity) && Object.hasOwn(activity.modes, order.mode) &&
        (order.repeat === undefined || (activity.max && Number.isSafeInteger(order.repeat) && order.repeat > 0));
}
export function addToPlan(def, state, order) {
    if (!projectOrderValid(def, order) || !validGoal(def, state, order) || quote(def, state, order.id, order.mode).reason)
        return false;
    const plan = state.plan ??= [];
    const index = plan.findIndex((entry) => entry.id === order.id);
    if (index >= 0)
        plan[index] = order;
    else
        plan.push(order);
    return true;
}
export function moveInPlan(state, index, offset) {
    const plan = state.plan;
    const other = index + offset;
    if (!plan?.[index] || !plan[other])
        return;
    [plan[index], plan[other]] = [plan[other], plan[index]];
}
export function removeFromPlan(state, id) {
    if (state.plan)
        state.plan = state.plan.filter((entry) => entry.id !== id);
}
