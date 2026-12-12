import { attributes, saveVersion } from './model.js';
export function readVillageSave(text, def) {
    if (!text)
        return null;
    try {
        const state = JSON.parse(text);
        if (state?.version !== saveVersion || !state.city || !state.life || !state.support || !Array.isArray(state.sequence)
            || !Number.isFinite(state.city.time) || !Number.isFinite(state.life.age)
            || !Number.isInteger(state.city.population) || !state.city.levels || !state.city.progress || !state.city.mastery
            || !Array.isArray(state.city.unlocks) || !Array.isArray(state.life.owned) || !Array.isArray(state.life.touched)
            || !state.life.equipped || !state.life.progress || !state.life.cooldown
            || !attributes.every(attr => Number.isFinite(state.life.xp?.[attr]) && state.life.xp[attr] >= 0))
            return null;
        if (typeof state.city.progress !== 'object' || Array.isArray(state.city.progress)
            || Object.entries(state.city.progress).some(([id, amount]) => !Object.hasOwn(def.activities, id)
                || def.activities[id].progress !== 'city' || !Number.isFinite(amount) || amount < 0))
            return null;
        if (!Array.isArray(state.life.workers) || new Set(state.life.workers).size !== state.life.workers.length
            || state.life.workers.some(id => typeof id !== 'string' || !Object.hasOwn(def.workers, id))
            || state.life.ended && state.life.workers.length)
            return null;
        if (state.life.combat && !Object.hasOwn(def.encounters, state.life.combat.id))
            return null;
        if ([...state.sequence, ...(state.active ? [state.active] : [])].some(choice => !def.activities[choice.id]?.modes[choice.mode]))
            return null;
        if (state.life.owned.some(id => !def.activities[id]?.equipment))
            return null;
        return state;
    }
    catch {
        return null;
    }
}
