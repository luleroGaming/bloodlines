import { validGoal } from './targets.js';
import { materialNames } from '../../content/names.js';
import { recordNotice } from './state.js';
import { availableModes } from './eligibility.js';
import { canPin } from './planning.js';
import { quote } from './production.js';
export function clearProject(state) {
    delete state.pinned;
    delete state.pinnedRepeat;
}
export function selectProject(def, state, choice) {
    if (!canPin(def, state, choice.id, choice.mode) || !validGoal(def, state, choice))
        return false;
    state.pinned = choice.id;
    state.pinnedRepeat = choice.repeat;
    return true;
}
export function togglePin(def, state, id, mode) {
    if (state.pinned === id)
        clearProject(state);
    else
        selectProject(def, state, { id, mode });
}
export function setDefault(def, state, id) {
    const output = def.activities[id]?.output;
    if (!output || state.life.ended || state.city.finished || !availableModes(def, state, id).includes('P'))
        return false;
    state.support[output] = id;
    recordNotice(state, materialNames[output] + ' · ' + def.activities[id].title);
    return true;
}
export function startReason(def, state, choice) {
    if (state.life.ended || state.city.finished || state.life.combat)
        return 'Unavailable.';
    if (state.life.recovery)
        return 'Still healing.';
    const { id, mode } = choice;
    const plan = quote(def, state, id, mode);
    if (plan.reason)
        return plan.reason;
    if (!validGoal(def, state, choice))
        return 'Invalid target.';
    return '';
}
export function start(def, state, id, mode = 'P', options = {}) {
    const choice = { ...options, id, mode };
    const reason = startReason(def, state, choice);
    if (reason) {
        recordNotice(state, reason);
        return false;
    }
    state.active = choice;
    state.notice = '';
    return true;
}
export function canEquip(def, state, id) {
    return (!!def.activities[id]?.equipment &&
        state.life.owned.includes(id) &&
        !state.active &&
        !state.life.combat &&
        !state.life.recovery &&
        !state.life.ended &&
        !state.city.finished);
}
export function equip(def, state, id) {
    if (!canEquip(def, state, id))
        return false;
    const item = def.activities[id].equipment;
    if (state.life.equipped[item.slot] === id)
        delete state.life.equipped[item.slot];
    else
        state.life.equipped[item.slot] = id;
    return true;
}
