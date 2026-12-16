import { eps, threshold, nextLevel, attributeLevel, deathAge, levels, recordNotice, mastery, stopActivity, finishLife, } from './state.js';
import { refreshGuild, demographicTick } from './town.js';
import { isProject } from './eligibility.js';
import { progressSlot, quote, recoveryPlan } from './production.js';
import { startReason } from './commands.js';
import { removeFromPlan } from './plan.js';
import { projectTitle } from '../../content/names.js';
import { attributes } from './model.js';
function complete(def, state, choice) {
    const a = def.activities[choice.id], id = choice.id;
    if (a.progress === 'item') {
        state.life.owned.push(a.grantsItem ?? id);
        delete state.life.progress[id];
    }
    else if (a.worker) {
        state.life.workers.push(a.worker);
        for (const mode of Object.keys(a.modes)) {
            const { progress, key } = progressSlot(state, id, a, mode);
            delete progress[key];
        }
    }
    else if (a.progress) {
        state.city.levels[id] = levels(state, id) + 1;
        delete (a.progress === 'city' ? state.city.progress : state.life.progress)[id];
        state.life.touched = state.life.touched.filter((key) => key !== id);
    }
    const entry = state.plan?.find((order) => order.id === id);
    if (entry && (entry.repeat == null || levels(state, id) >= entry.repeat))
        removeFromPlan(state, id);
    if (a.opensTier)
        state.city.tier = Math.max(state.city.tier, a.opensTier);
    if (a.guild)
        state.city.finished = true;
    state.active = null;
    const label = a.worker ? 'Hired' : a.progress === 'site' ? 'Found' : 'Done';
    recordNotice(state, label + ' · ' + projectTitle(a, levels(state, id)), isProject(a) ? id : undefined);
}
export function advance(def, state, months, rng = Math.random, forecast = false) {
    let left = months;
    while (left > eps &&
        !state.life.ended &&
        !state.city.finished &&
        !state.life.combat &&
        (state.active || state.life.recovery)) {
        const active = state.active, recovery = state.life.recovery;
        const plan = recovery && recovery.remaining > eps
            ? recoveryPlan(def, state)
            : active
                ? quote(def, state, active.id, active.mode)
                : null;
        if (plan?.reason || (recovery && recovery.remaining > eps && (!plan || !(plan.net > eps)))) {
            stopActivity(state);
            recordNotice(state, plan?.reason || 'Check rest.');
            break;
        }
        const ageAt = forecast ? Infinity : deathAge(def, state);
        const levelAt = Math.min(...attributes.map((id) => {
            const rate = plan?.xp?.[id] ?? 0;
            return rate ? (threshold(nextLevel(state, id)) - state.life.xp[id]) / rate : Infinity;
        }));
        const endAt = recovery
            ? recovery.remaining > eps
                ? recovery.remaining / plan.net
                : Math.max(0, recovery.until - state.city.time)
            : (plan?.months ?? Infinity);
        const dt = Math.max(0, Math.min(left, forecast ? Infinity : state.city.month + 1 - state.city.time, ageAt - state.life.age, levelAt, endAt));
        for (const attr of attributes)
            state.life.xp[attr] += (plan?.xp?.[attr] ?? 0) * dt;
        for (const part of plan?.parts ?? [])
            state.city.mastery[part.id] = mastery(state, part.id) + part.weight * dt;
        if (active && plan?.effort !== undefined) {
            const a = def.activities[active.id];
            const { progress, key } = progressSlot(state, active.id, a, active.mode);
            progress[key] = (progress[key] ?? 0) + plan.speed * dt;
            if (a.progress === 'city' && dt > eps && !state.life.touched.includes(active.id))
                state.life.touched.push(active.id);
        }
        state.city.time += dt;
        state.life.age += dt;
        left -= dt;
        if (recovery) {
            recovery.remaining = Math.max(0, recovery.remaining - (plan?.net ?? 0) * dt);
            if (recovery.remaining <= eps && state.city.time + eps >= recovery.until) {
                state.life.recovery = null;
                recordNotice(state, 'Healed.');
            }
        }
        else if (active && endAt <= dt + eps)
            complete(def, state, active);
        else if (active?.target &&
            attributeLevel(state.life.xp[active.target.attribute]) >= active.target.level) {
            state.active = null;
            recordNotice(state, active.target.attribute + ' Lv ' + active.target.level);
        }
        if (state.city.finished)
            break;
        if (!forecast && state.city.time + eps >= state.city.month + 1) {
            state.city.month++;
            demographicTick(def, state, rng);
        }
        if (!forecast) {
            refreshGuild(def, state);
            if (state.life.age + eps >= deathAge(def, state))
                finishLife(state);
        }
        if (active && !state.active && !state.life.ended) {
            const repeat = active.repeat;
            if (repeat && levels(state, active.id) < repeat && !startReason(def, state, active))
                state.active = active;
        }
        if (dt <= eps && endAt > eps)
            break;
    }
    return months - left;
}
