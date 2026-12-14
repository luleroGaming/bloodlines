import { start } from './commands.js';
import { availableModes } from './eligibility.js';
import { advance } from './simulation.js';
import { attributeLevel, eps, nextLevel, remainingLife } from './state.js';
import { actionOptions } from './targets.js';
function forecast(def, state, choice, limit) {
    const copy = JSON.parse(JSON.stringify(state));
    if (limit <= eps || !start(def, copy, choice.id, choice.mode, choice))
        return;
    const months = advance(def, copy, limit, undefined, true);
    const target = choice.target;
    const finished = target
        ? attributeLevel(copy.life.xp[target.attribute]) >= target.level
        : copy.pinned !== state.pinned;
    if (finished)
        return { state: copy, months };
}
function drills(def, state, limit) {
    return Object.entries(def.activities).flatMap(([id, activity]) => {
        if (activity.group !== 'training')
            return [];
        return availableModes(def, state, id).flatMap((mode) => actionOptions(def, state, id, mode).targets.flatMap((attribute) => {
            const choice = { id, mode, target: { attribute, level: nextLevel(state, attribute) } };
            const result = forecast(def, state, choice, limit);
            return result ? [{ ...result, choice }] : [];
        }));
    });
}
export function pinnedTrainingPlan(def, state) {
    const id = state.pinned;
    if (!id || state.life.ended || state.life.combat || state.life.recovery || state.city.finished)
        return;
    const mode = availableModes(def, state, id)[0];
    if (!mode)
        return;
    const goal = { id, mode };
    const limit = remainingLife(def, state);
    if (limit <= eps)
        return;
    const direct = forecast(def, state, goal, limit * 2)?.months;
    const fits = direct !== undefined && direct <= limit;
    let best = fits ? direct : Infinity;
    let plan;
    const consider = (after, steps, preparation) => {
        const work = forecast(def, after, goal, Math.min(limit, best) - preparation);
        if (!work || preparation + work.months >= best - eps)
            return;
        best = preparation + work.months;
        plan = { steps, preparation, total: best, direct };
    };
    const first = drills(def, state, limit);
    for (const step of first)
        consider(step.state, [step.choice], step.months);
    if (!plan) {
        for (const step of first) {
            for (const second of drills(def, step.state, limit - step.months))
                consider(second.state, [step.choice, second.choice], step.months + second.months);
        }
    }
    // An early building can need several levels before any plan fits a life.
    // Keep the four most promising partial plans at each depth for this case.
    if (!plan && !fits) {
        let candidates = first.map((step) => ({
            state: step.state, steps: [step.choice], preparation: step.months,
        }));
        for (let depth = 1; depth < 4 && !plan; depth++) {
            const ranked = candidates.map((candidate) => ({
                ...candidate,
                finish: candidate.preparation +
                    (forecast(def, candidate.state, goal, limit * 2)?.months ?? Infinity),
            })).sort((a, b) => a.finish - b.finish).slice(0, 4);
            candidates = ranked.flatMap((candidate) => drills(def, candidate.state, limit - candidate.preparation).map((step) => ({
                state: step.state,
                steps: [...candidate.steps, step.choice],
                preparation: candidate.preparation + step.months,
            })));
            if (depth >= 2)
                for (const candidate of candidates)
                    consider(candidate.state, candidate.steps, candidate.preparation);
        }
    }
    return plan;
}
