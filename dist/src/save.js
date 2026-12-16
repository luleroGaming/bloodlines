import { validGoal } from './game/targets.js';
import { lifeVariation, startingAge } from '../content/progression.js';
import { attributes, materials, saveVersion } from './game/model.js';
import { isPinnable, isProject } from './game/eligibility.js';
import { projectOrderValid } from './game/plan.js';
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const amount = (n) => Number.isFinite(n) && n >= 0;
const dictionary = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const unique = (values) => Array.isArray(values) &&
    new Set(values).size === values.length &&
    values.every((value) => typeof value === 'string');
function amounts(values, valid) {
    return dictionary(values) && Object.entries(values).every(([id, n]) => amount(n) && valid(id, n));
}
function validCity(city, def) {
    // The clock may already have ticked at a floating-point month boundary.
    if (!amount(city.time) ||
        !count(city.month) ||
        Math.abs(city.month - city.time) > 1 ||
        city.month > city.time + 1e-8 ||
        !count(city.population) ||
        !count(city.arrivals) ||
        !count(city.tier) ||
        typeof city.guildAllowed !== 'boolean' ||
        typeof city.finished !== 'boolean')
        return false;
    const activities = Object.values(def.activities);
    if (city.tier > 0 && !activities.some((a) => a.opensTier === city.tier))
        return false;
    return (amounts(city.levels, (id, n) => isProject(def.activities[id]) && count(n) && n <= (def.activities[id].max?.(city.tier) ?? 1)) &&
        amounts(city.progress, (id) => def.activities[id]?.progress === 'city') &&
        amounts(city.mastery, (id) => Object.hasOwn(def.activities, id)) &&
        amounts(city.eligible, (id, n) => Object.hasOwn(def.residents, id) && count(n)) &&
        unique(city.unlocks) &&
        city.unlocks.every((id) => Object.hasOwn(def.residents, id) || Object.values(def.encounters).some((e) => e.unlock === id)));
}
function validFighter(f) {
    return (count(f.hp) &&
        f.hp > 0 &&
        count(f.max) &&
        f.max >= f.hp &&
        amount(f.damage) &&
        amount(f.accuracy) &&
        f.accuracy <= 1 &&
        amount(f.armor));
}
function validLife(life, def) {
    const { age, modifier, combat, recovery, hunt, log } = life;
    if (!count(life.number) ||
        life.number < 1 ||
        !amount(age) ||
        age < startingAge ||
        typeof life.ended !== 'boolean' ||
        !amount(modifier) ||
        modifier < lifeVariation.min ||
        modifier > lifeVariation.max ||
        !attributes.every((attr) => amount(life.xp[attr])))
        return false;
    if (log !== undefined &&
        (!Array.isArray(log) ||
            log.some((entry) => !amount(entry.age) ||
                entry.age < startingAge ||
                entry.age > age ||
                typeof entry.message !== 'string' ||
                (entry.project !== undefined &&
                    (typeof entry.project !== 'string' || !isProject(def.activities[entry.project]))))))
        return false;
    if (!unique(life.workers) ||
        life.workers.some((id) => !Object.hasOwn(def.workers, id)) ||
        !unique(life.owned) ||
        life.owned.some((id) => !def.activities[id]?.equipment) ||
        !dictionary(life.equipped) ||
        Object.entries(life.equipped).some(([slot, id]) => !life.owned.includes(id) || def.activities[id].equipment?.slot !== slot))
        return false;
    if (!unique(life.touched) ||
        life.touched.some((id) => def.activities[id]?.progress !== 'city') ||
        !amounts(life.cooldown, (id) => Object.hasOwn(def.encounters, id)) ||
        !amounts(life.progress, (key) => {
            const kind = def.activities[key]?.progress;
            if (kind === 'item' || kind === 'site')
                return true;
            const split = key.lastIndexOf('.');
            const job = def.activities[key.slice(0, split)];
            return job?.progress === 'recruitment' && Object.hasOwn(job.modes, key.slice(split + 1));
        }))
        return false;
    if ((life.ended && (combat || recovery || life.workers.length)) || (combat && recovery))
        return false;
    if (hunt !== null && (!amount(hunt.speed) || !amount(hunt.effort) || !amount(hunt.recovery)))
        return false;
    if (recovery !== null && (!amount(recovery.remaining) || !amount(recovery.until)))
        return false;
    return (combat === null ||
        (typeof combat.id === 'string' &&
            Object.hasOwn(def.encounters, combat.id) &&
            validFighter(combat.hero) &&
            validFighter(combat.enemy) &&
            count(combat.rounds) &&
            (combat.turn === 'hero' || combat.turn === 'enemy') &&
            Array.isArray(combat.events) &&
            combat.events.every((event) => typeof event === 'string')));
}
function validSupport(def, support) {
    return (dictionary(support) &&
        Object.entries(support).every(([key, id]) => typeof id === 'string' && def.activities[id]?.output === key) &&
        materials.every((key) => !def.defaults[key] || !!support[key]));
}
function validChoice(def, state, choice) {
    const { id, mode } = choice;
    if (typeof id !== 'string' ||
        !Object.hasOwn(def.activities, id) ||
        typeof mode !== 'string' ||
        !Object.hasOwn(def.activities[id].modes, mode))
        return false;
    return validGoal(def, state, choice);
}
export function readVillageSave(text, def, devUnlockQol = false) {
    if (!text)
        return null;
    try {
        const state = JSON.parse(text);
        if (state?.version !== saveVersion ||
            !validCity(state.city, def) ||
            !validLife(state.life, def) ||
            !validSupport(def, state.support) ||
            typeof state.notice !== 'string')
            return null;
        const { version, city, life, support, active, notice, pinned } = state;
        state.devUnlockQol = devUnlockQol;
        if (active !== null &&
            (life.ended || life.combat || life.recovery || state.city.finished || !validChoice(def, state, active)))
            return null;
        const snapshot = { version, city, life, support, active, notice };
        if (devUnlockQol)
            snapshot.devUnlockQol = true;
        if (Array.isArray(state.plan)) {
            const seen = new Set();
            snapshot.plan = state.plan.flatMap((entry) => {
                if (!projectOrderValid(def, entry) || seen.has(entry.id))
                    return [];
                seen.add(entry.id);
                const { id, mode, repeat } = entry;
                return [{ id, mode, repeat }];
            });
        }
        else if (typeof pinned === 'string' && isPinnable(def.activities[pinned])) {
            const { pinnedRepeat } = state;
            const mode = Object.keys(def.activities[pinned].modes)[0];
            snapshot.plan = [{
                    id: pinned, mode,
                    repeat: pinnedRepeat !== undefined && validGoal(def, state, { id: pinned, mode, repeat: pinnedRepeat })
                        ? pinnedRepeat : undefined,
                }];
        }
        return snapshot;
    }
    catch {
        return null;
    }
}
