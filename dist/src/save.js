import { activities, budget, flags, places, projects, skillCap, skillXPPerMonth, startingTown, tools } from '../content/world.js';
import { isCompleted, isFinished, isTown, newGame, paymentBlock, routeTo, skillIds, trainingSpeed, xpCap } from './game.js';
const saveKey = 'bloodlines-river-crossing-v1';
const founderKey = 'bloodlines-founder-v1';
function record(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
}
function integer(value) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function list(value, allowed) {
    return Array.isArray(value) && value.every(item => typeof item === 'string' && allowed.includes(item))
        && new Set(value).size === value.length;
}
function validActive(value, state) {
    const { life } = state;
    if (value === null)
        return true;
    if (!record(value) || !integer(value.elapsed) || value.elapsed > life.age || life.ended || isFinished(state))
        return false;
    if (typeof value.gatheringMonths !== 'number' || !Number.isFinite(value.gatheringMonths) || value.gatheringMonths < 0)
        return false;
    const finite = typeof value.months === 'number' && Number.isFinite(value.months) && value.months > value.elapsed
        && value.gatheringMonths < value.months;
    if (value.id === 'travel') {
        return finite && typeof value.destination === 'string' && !!routeTo(life.place, value.destination);
    }
    if (typeof value.id !== 'string' || !Object.hasOwn(activities, value.id))
        return false;
    const id = value.id;
    const work = activities[id];
    if (work.place !== life.place || isCompleted(state, id))
        return false;
    if (work.kind === 'training') {
        if (!integer(value.trainingRate) || value.trainingRate < skillXPPerMonth || value.trainingRate > trainingSpeed(6))
            return false;
        return value.target === undefined ? value.months === null : finite && integer(value.target) && value.target <= skillCap;
    }
    // An older activity can have a different quote. Keep its saved duration and check that deductions are still affordable.
    return finite && !paymentBlock(state, work);
}
export function restore(value) {
    if (!record(value) || !record(value.world) || !record(value.life))
        return null;
    const { world, life } = value;
    if (value.version !== 5) {
        const migrated = migrateRiverSave(value.version, world, life);
        return migrated ? restore(migrated) : null;
    }
    const knownTowns = Object.keys(places).filter(isTown);
    if (!list(world.flags, flags) || !list(world.towns, knownTowns) || !world.towns.includes(startingTown)
        || !record(world.projects) || !Object.entries(world.projects).every(([id, count]) => Object.hasOwn(projects, id) && integer(count) && count <= projects[id].stages.length))
        return null;
    if (!integer(life.number) || life.number < 1 || !integer(life.age) || life.age > budget
        || typeof life.place !== 'string' || !Object.hasOwn(places, life.place)
        || !integer(life.coins) || !integer(life.standing) || !list(life.tools, Object.keys(tools))
        || !record(life.xp) || typeof life.ended !== 'boolean' || !list(life.done, Object.keys(activities)))
        return null;
    const xp = life.xp;
    if (!skillIds.every(skill => !Object.hasOwn(xp, skill) || (integer(xp[skill]) && Number(xp[skill]) <= xpCap)))
        return null;
    const state = { ...value, life: { ...life, xp: Object.fromEntries(skillIds.map(skill => [skill, xp[skill] ?? 0])) } };
    if ((life.age === budget && !life.ended && !isFinished(state)) || !validActive(life.active, state))
        return null;
    return state;
}
// Only historical migrations interpret historical content IDs and save fields.
function migrateRiverSave(version, world, life) {
    if (version === 1 || version === 2) {
        if (!list(world.discoveries, ['timber', 'tracks', 'ferry']) || !list(world.tools, ['axe', 'spear'])
            || !record(life.xp) || !Array.isArray(life.done))
            return null;
        const active = record(life.active) ? {
            ...life.active,
            gatheringMonths: version === 1 ? 0 : life.active.gatheringMonths,
            trainingRate: typeof life.active.id === 'string' && Object.hasOwn(activities, life.active.id)
                && activities[life.active.id].kind === 'training' ? skillXPPerMonth : undefined,
        } : life.active;
        const { timber: _stock, ...currentLife } = life;
        const { tools: oldTools, discoveries, ...currentWorld } = world;
        const done = new Set(life.done);
        if (discoveries.includes('tracks'))
            done.add('tracks');
        return { version: 3, world: { ...currentWorld, discoveries: discoveries.filter(id => id !== 'tracks') },
            life: { ...currentLife, tools: oldTools, done: [...done], xp: { ...life.xp, fieldcraft: 0, stewardship: 0 }, active } };
    }
    if (version === 3) {
        if (!list(world.discoveries, ['timber', 'ferry']) || !Array.isArray(life.done) || !record(life.xp))
            return null;
        const oldXP = life.xp;
        const oldSkills = ['woodworking', 'arms', 'athletics', 'fieldcraft', 'stewardship'];
        if (!oldSkills.every(skill => integer(oldXP[skill])))
            return null;
        const xp = Object.fromEntries(skillIds.map(skill => [skill, Math.min(xpCap, Number(oldXP[skill] ?? 0))]));
        const done = new Set(life.done);
        if (world.discoveries.includes('timber'))
            done.add('survey');
        let active = life.active;
        if (record(active) && typeof active.id === 'string' && Object.hasOwn(activities, active.id)) {
            const work = activities[active.id];
            if (work.kind === 'training') {
                if (xp[work.skill] === xpCap)
                    active = null;
                else if (integer(active.target) && active.target > skillCap && integer(active.elapsed)
                    && integer(active.trainingRate) && active.trainingRate > 0) {
                    active = { ...active, target: skillCap, months: active.elapsed + Math.ceil((xpCap - xp[work.skill]) / active.trainingRate) };
                }
            }
        }
        const visitedCity = life.place === 'city' || world.guild === true
            || life.done.some(id => id === 'report' || id === 'commission' || id === 'hall');
        return { version: 4, world: { ...world, discoveries: world.discoveries.filter(id => id === 'ferry'),
                towns: visitedCity ? ['town', 'city'] : ['town'] }, life: { ...life, xp, done: [...done], active } };
    }
    if (version !== 4 || !list(world.discoveries, ['ferry']) || !integer(world.bridge)
        || typeof world.wolfCleared !== 'boolean' || typeof world.guild !== 'boolean')
        return null;
    const oldFlags = [...world.discoveries];
    if (world.wolfCleared)
        oldFlags.push('wolfCleared');
    if (world.guild)
        oldFlags.push('guild');
    return { version: 5, world: { flags: oldFlags, towns: world.towns, projects: { bridge: world.bridge } }, life };
}
export function importFounderSave(value) {
    if (!record(value) || (value.version !== 1 && value.version !== 2 && value.version !== 3)
        || !record(value.world) || !record(value.life))
        return null;
    const { world, life } = value;
    if (typeof world.guild !== 'boolean' || typeof world.chart !== 'boolean' || !integer(life.number) || life.number < 1)
        return null;
    const state = newGame();
    state.life.number = life.number;
    if (world.chart)
        state.life.done.push('survey');
    if (world.guild) {
        state.world.flags.push('guild', 'wolfCleared');
        state.world.projects.bridge = projects.bridge.stages.length;
        state.world.towns.push('city');
        state.life.place = 'city';
    }
    return state;
}
export function loadGame(storage) {
    const current = storage.getItem(saveKey);
    if (current !== null) {
        const state = restore(JSON.parse(current));
        return state ? { state, status: 'loaded' } : { state: newGame(), status: 'invalid' };
    }
    const previous = storage.getItem(founderKey);
    const state = previous === null ? null : importFounderSave(JSON.parse(previous));
    return state ? { state, status: 'imported' } : { state: newGame(), status: 'new' };
}
export function storeGame(storage, state) {
    storage.setItem(saveKey, JSON.stringify(state));
}
