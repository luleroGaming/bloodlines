import { materialNames } from '../../content/names.js';
import { nextLevel, recordNotice } from './state.js';
import { availableModes, actionOptions } from './eligibility.js';
import { activityDetails, quote } from './planning.js';
export function togglePin(def, state, id, mode) {
    if (!activityDetails(def, state, id, mode).canPin)
        return;
    if (state.pinned === id)
        delete state.pinned;
    else
        state.pinned = id;
}
export function activityChoice(def, state, id, mode, attribute, goal) {
    const { targets, training, repeat } = actionOptions(def, state, id, mode);
    if (attribute && targets.includes(attribute) && (training || goal !== undefined)) {
        return { id, mode, target: { attribute, level: goal ?? nextLevel(state, attribute) } };
    }
    return repeat && goal !== undefined ? { id, mode, repeat: goal } : { id, mode };
}
export function setDefault(def, state, id) {
    const output = def.activities[id]?.output;
    if (!output || state.life.ended || state.city.finished || !availableModes(def, state, id).includes('P'))
        return false;
    state.support[output] = id;
    recordNotice(state, materialNames[output] + ' · ' + def.activities[id].title);
    return true;
}
function validGoal(state, choice, options) {
    const { target, repeat } = choice;
    if (target) {
        const { attribute, level } = target;
        if (repeat !== undefined || !options.targets.includes(attribute) || !Number.isSafeInteger(level))
            return false;
        const next = nextLevel(state, attribute);
        return level >= next && (options.custom || level === next);
    }
    return repeat === undefined || !!options.repeat && Number.isSafeInteger(repeat)
        && repeat >= options.repeat.min && repeat <= options.repeat.max;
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
    if ((choice.target || choice.repeat !== undefined) && !validGoal(state, choice, actionOptions(def, state, id, mode)))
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
export function equip(def, state, id) {
    const item = def.activities[id]?.equipment;
    if (!item || !state.life.owned.includes(id) || state.active || state.life.combat || state.life.recovery)
        return false;
    if (state.life.equipped[item.slot] === id)
        delete state.life.equipped[item.slot];
    else
        state.life.equipped[item.slot] = id;
    return true;
}
