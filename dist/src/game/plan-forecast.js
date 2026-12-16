import { start, startReason } from './commands.js';
import { availableModes } from './eligibility.js';
import { activeProgress } from './planning.js';
import { advance } from './simulation.js';
import { attributeLevel, eps, nextLevel, remainingLife } from './state.js';
import { actionOptions } from './targets.js';
function copyState(state) {
    const copy = JSON.parse(JSON.stringify(state));
    copy.active = null;
    return copy;
}
function run(def, copy, choice) {
    const budget = remainingLife(def, copy);
    if (budget <= eps || !start(def, copy, choice.id, choice.mode, choice))
        return 0;
    return advance(def, copy, budget, undefined, true);
}
export function forecastPlan(def, source, orders, prep) {
    const copy = copyState(source);
    copy.plan = [...orders];
    if (prep) {
        if (!run(def, copy, prep))
            return;
        const target = prep.target;
        if (target
            ? attributeLevel(copy.life.xp[target.attribute]) < target.level
            : !def.activities[prep.id].worker || !copy.life.workers.includes(def.activities[prep.id].worker))
            return;
    }
    let first;
    for (const [index, order] of orders.entries()) {
        const progress = { completed: index, fraction: 0, first };
        if (remainingLife(def, copy) <= eps)
            return progress;
        const reason = startReason(def, copy, order);
        if (reason)
            return { ...progress, blocked: reason };
        const elapsed = run(def, copy, order);
        if (copy.plan.some((entry) => entry.id === order.id)) {
            const bar = activeProgress(def, copy)?.bar;
            return {
                ...progress,
                fraction: bar ? bar.value / bar.max : 0,
                level: order.repeat ? (copy.city.levels[order.id] ?? 0) : undefined,
                blocked: !copy.active || !elapsed ? copy.notice || 'Work stopped.' : undefined,
            };
        }
        if (index === 0)
            first = copy.city.time - source.city.time;
    }
    return { completed: orders.length, fraction: 0, total: copy.city.time - source.city.time, first };
}
export function reachImprovement(before, after) {
    if (before.completed !== after.completed)
        return after.completed - before.completed;
    if (before.total !== undefined && after.total !== undefined)
        return before.total - after.total;
    if ((before.level ?? 0) !== (after.level ?? 0))
        return (after.level ?? 0) - (before.level ?? 0);
    return after.fraction - before.fraction;
}
// Omit the hidden lifespan roll and round simulation noise between drill boundaries.
export function planForecastKey(state) {
    const { city, life, support, plan, devUnlockQol } = state;
    return JSON.stringify([
        plan, support, city.population, city.tier, city.levels, city.progress, city.unlocks, city.guildAllowed,
        life.number, life.age, life.xp, life.workers, life.owned, life.equipped, life.progress, life.hunt,
        life.recovery, life.ended, !!life.combat, city.finished, devUnlockQol,
    ], (_, value) => typeof value === 'number' ? Math.round(value * 1e5) / 1e5 : value);
}
function bestDrill(def, state, orders, baseline) {
    let best = baseline;
    let next;
    for (const [id, activity] of Object.entries(def.activities)) {
        if (activity.group !== 'training')
            continue;
        for (const mode of availableModes(def, state, id)) {
            for (const attribute of actionOptions(def, state, id, mode).targets) {
                const choice = { id, mode, target: { attribute, level: nextLevel(state, attribute) } };
                const copy = copyState(state);
                const months = run(def, copy, choice);
                if (!months || attributeLevel(copy.life.xp[attribute]) < choice.target.level)
                    continue;
                const result = forecastPlan(def, copy, orders);
                if (!result)
                    continue;
                const reach = {
                    ...result,
                    total: result.total === undefined ? undefined : months + result.total,
                    first: result.first === undefined ? undefined : months + result.first,
                };
                if (reachImprovement(best, reach) <= eps)
                    continue;
                best = reach;
                next = { choice, state: copy, months, reach };
            }
        }
    }
    return next;
}
export function nextEducationStep(def, state, orders = state.plan ?? []) {
    if (!orders.length)
        return;
    const baseline = forecastPlan(def, state, orders);
    const drill = baseline && bestDrill(def, state, orders, baseline);
    if (drill)
        return { choice: drill.choice, reach: drill.reach };
}
export function forecastEducation(def, state, orders = state.plan ?? []) {
    if (!orders.length)
        return;
    const direct = forecastPlan(def, state, orders);
    if (!direct)
        return;
    let current = state;
    let training = 0;
    let after = direct;
    const steps = [];
    for (let baseline = direct;;) {
        const next = bestDrill(def, current, orders, baseline);
        if (!next)
            break;
        steps.push({ choice: next.choice, key: planForecastKey(current) });
        current = next.state;
        training += next.months;
        after = {
            ...next.reach,
            total: next.reach.total === undefined ? undefined : next.reach.total + training - next.months,
            first: next.reach.first === undefined ? undefined : next.reach.first + training - next.months,
        };
        // The following level compares from its own starting point.
        baseline = {
            ...next.reach,
            total: next.reach.total === undefined ? undefined : next.reach.total - next.months,
            first: next.reach.first === undefined ? undefined : next.reach.first - next.months,
        };
    }
    return { direct, after, training, steps, endKey: planForecastKey(current) };
}
