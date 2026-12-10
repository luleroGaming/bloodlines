import { activities, birthTowns, bridgeStages, budget, charterLevel, cityRewards, encounterHealth, exits, hallCost, skillCap, skills, skillXPPerMonth, standingRequired, travel, workshop, xpPerLevel } from '../content/world.js';
const skillIds = Object.keys(skills);
function newLife(number, place = 'town') {
    return { number, place, age: 0, xp: { woodworking: 0, arms: 0, athletics: 0, fieldcraft: 0, stewardship: 0 },
        coins: 0, standing: 0, tools: [], done: [], active: null, ended: false };
}
export function newGame() {
    return { version: 4, world: { discoveries: [], towns: ['town'], bridge: 0, wolfCleared: false, guild: false }, life: newLife(1) };
}
export const hasDiscovery = (state, id) => id === 'timber' ? state.life.done.includes('survey') : state.world.discoveries.includes(id);
export const hasTool = (state, id) => state.life.tools.includes(id);
export const skillLevel = (xp) => Math.floor(xp / xpPerLevel);
const xpCap = skillCap * xpPerLevel;
export const bridgeOpen = (state) => state.world.bridge === bridgeStages.length;
export const timberRate = (state) => hasDiscovery(state, 'timber') ? hasTool(state, 'axe') ? 2 : 1 : 0;
const trainingSpeed = (level) => skillXPPerMonth + Math.min(3, Math.floor(level / 2));
const hasTracks = (state) => state.life.done.includes('tracks');
export function wolfAdvantage(state) {
    return hasTool(state, 'spear') || hasTracks(state) || skillLevel(state.life.xp.arms) >= 1;
}
export function wolfExchange(state, rounds) {
    const arms = skillLevel(state.life.xp.arms);
    const tracks = hasTracks(state);
    const strike = 2 + (hasTool(state, 'spear') ? 2 : 0) + Math.max(arms, tracks ? 1 : 0);
    const counter = arms || tracks ? 2 : 3;
    const roundsToWin = Math.ceil(encounterHealth.wolf / strike);
    const roundsToLose = Math.ceil(encounterHealth.character / counter);
    const duration = Math.min(roundsToWin, roundsToLose);
    const elapsed = Math.min(rounds, duration);
    const counters = Math.min(elapsed, roundsToWin - 1);
    return {
        duration,
        character: Math.max(0, encounterHealth.character - counters * counter),
        wolf: Math.max(0, encounterHealth.wolf - elapsed * strike),
    };
}
function timberCost(state, id) {
    if (id === 'bridge')
        return bridgeStages[state.world.bridge]?.timber ?? 0;
    if (id === 'spear')
        return workshop.spearTimber;
    if (id === 'sharpen')
        return workshop.sharpeningTimber;
    return 0;
}
export function isCompleted(state, id) {
    const { life, world } = state;
    return life.done.includes(id)
        || (id === 'ferry' && hasDiscovery(state, 'ferry'))
        || (id === 'wolf' && world.wolfCleared)
        || (id === 'bridge' && bridgeOpen(state))
        || (id === 'axe' && hasTool(state, 'axe'))
        || (id === 'spear' && hasTool(state, 'spear'));
}
export function offer(state, assignment) {
    const { life, world } = state;
    const { id } = assignment;
    const action = id === 'travel' ? travel : activities[id];
    const level = skillLevel(life.xp[action.skill]);
    const trainingRate = 'kind' in action && action.kind === 'training' ? trainingSpeed(level) : undefined;
    const unavailable = (months, reason = '', timber = 0, gatheringMonths = 0) => ({
        months,
        timber,
        gatheringMonths,
        skill: action.skill,
        xp: 'xp' in action ? action.xp : 0,
        trainingRate,
        reason: life.ended || world.guild ? 'This life has ended' : reason || (life.active ? 'An activity is running' : ''),
    });
    if (id === 'travel') {
        const { destination } = assignment;
        const crossing = destination === 'city' || life.place === 'city';
        const months = Math.max(1, (crossing ? travel.crossingMonths : travel.trackMonths) - level);
        if (!exits[life.place].includes(destination))
            return unavailable(months, 'No route from here');
        if (crossing && !bridgeOpen(state))
            return unavailable(months, 'Finish the bridge first');
        return unavailable(months);
    }
    const work = activities[id];
    const stage = bridgeStages[world.bridge];
    const timber = timberCost(state, id);
    const rate = timberRate(state);
    const gatheringMonths = rate ? timber / rate : 0;
    let months;
    if (work.kind === 'training') {
        months = assignment.target === undefined ? null
            : Math.max(0, Math.ceil((assignment.target * xpPerLevel - life.xp[work.skill]) / trainingSpeed(level)));
    }
    else if (work.kind === 'bridge') {
        months = stage ? Math.max(1, stage.months - level * 2) : 0;
    }
    else if (work.kind === 'encounter') {
        months = wolfExchange(state, 0).duration;
    }
    else {
        months = Math.max(1, work.months - level * (id === 'commission' || id === 'spear' ? 2 : 1));
    }
    let reason = '';
    if (life.place !== work.place)
        reason = 'Available elsewhere';
    else if (isCompleted(state, id))
        reason = 'Completed';
    else if (id === 'bridge' && !world.wolfCleared)
        reason = 'Clear the wolf from the worksite';
    else if (id === 'bridge' && stage && level < stage.level)
        reason = 'Requires Woodworking ' + stage.level;
    else if (timber && !rate)
        reason = 'Survey the timber stand first';
    else if (id === 'axe' && life.coins < workshop.axePrice)
        reason = 'Requires ' + workshop.axePrice + ' coins';
    else if (id === 'hall' && level < charterLevel)
        reason = 'Requires Stewardship ' + charterLevel;
    else if (id === 'hall' && life.standing < standingRequired)
        reason = 'Requires ' + standingRequired + ' standing';
    else if (id === 'hall' && life.coins < hallCost)
        reason = 'Requires ' + hallCost + ' coins';
    else if (id === 'found' && !life.done.includes('hall'))
        reason = 'Reserve a hall first';
    else if (work.kind === 'training' && level >= skillCap)
        reason = 'At the level ' + skillCap + ' cap';
    else if (work.kind === 'training' && assignment.target !== undefined && assignment.target > skillCap)
        reason = 'The current skill cap is level ' + skillCap;
    else if (work.kind === 'training' && assignment.target !== undefined
        && (!Number.isSafeInteger(assignment.target) || !Number.isSafeInteger(assignment.target * xpPerLevel) || !months))
        reason = 'Choose a higher whole level';
    return unavailable(months === null ? null : months + gatheringMonths, reason, timber, gatheringMonths);
}
export function start(state, assignment) {
    const { months, reason, gatheringMonths, trainingRate } = offer(state, assignment);
    if (reason)
        return false;
    state.life.active = { ...assignment, elapsed: 0, months, gatheringMonths, trainingRate };
    return true;
}
function complete(state, active) {
    const { life, world } = state;
    const { id } = active;
    if (id === 'travel') {
        life.place = active.destination;
        if (active.destination === 'city' && !world.towns.includes('city'))
            world.towns.push('city');
        return { id, message: 'You arrived.' };
    }
    switch (id) {
        case 'mill':
            life.coins += workshop.millPay;
            return { id, message: 'The mill paid ' + workshop.millPay + ' coins. Its workers used to supply timber for the old bridge.' };
        case 'axe':
            life.coins -= workshop.axePrice;
            life.tools.push('axe');
            break;
        case 'spear':
            life.tools.push('spear');
            break;
        case 'sharpen':
            life.coins += workshop.sharpeningPay;
            break;
        case 'ferry':
            world.discoveries.push('ferry');
            return { id, message: 'You found a ferry ledger that names the families who once kept the crossing open.' };
        case 'wolf':
            if (wolfExchange(state, active.elapsed).wolf > 0) {
                return { id, message: 'The wolf forced you to retreat. Try a spear, Arms training, or following its tracks.' };
            }
            world.wolfCleared = true;
            return { id, message: 'The wolf retreated into the Greywood. The worksite is clear.' };
        case 'bridge': {
            const stage = bridgeStages[world.bridge];
            world.bridge++;
            return { id, message: bridgeOpen(state) ? 'The bridge is open. Dunmere is now within reach.' : stage.name + ' is complete.' };
        }
        case 'commission':
        case 'report':
            life.coins += cityRewards[id].coins;
            life.standing += cityRewards[id].standing;
            break;
        case 'paid':
            life.coins += cityRewards.paid.coins;
            break;
        case 'hall':
            life.coins -= hallCost;
            break;
        case 'found':
            world.guild = true;
            break;
    }
    if (id === 'survey' || id === 'tracks' || id === 'sharpen' || id === 'commission' || id === 'report' || id === 'hall')
        life.done.push(id);
    const action = activities[id];
    return { id, message: action.kind === 'training'
            ? 'Reached ' + action.skill + ' level ' + skillLevel(life.xp[action.skill]) + '.'
            : action.title + ' — complete.' };
}
export function advanceMonth(state) {
    const { life } = state;
    const { active } = life;
    if (!active || life.ended || state.world.guild)
        return null;
    life.age++;
    active.elapsed++;
    const work = active.id === 'travel' ? travel : activities[active.id];
    const training = 'kind' in work && work.kind === 'training';
    if (training)
        life.xp[work.skill] = Math.min(xpCap, life.xp[work.skill] + (active.trainingRate ?? skillXPPerMonth));
    let result = null;
    if ((training && life.xp[work.skill] >= xpCap) || (active.months !== null && active.elapsed >= active.months)) {
        life.active = null;
        result = complete(state, active);
        if ('xp' in work)
            life.xp[work.skill] = Math.min(xpCap, life.xp[work.skill] + work.xp);
    }
    if (life.age >= budget && !state.world.guild)
        endLife(state);
    return result;
}
export function cancel(state) {
    if (!state.life.active)
        return false;
    state.life.active = null;
    return true;
}
export function endLife(state) {
    if (state.life.ended || state.world.guild)
        return false;
    state.life.active = null;
    state.life.ended = true;
    return true;
}
export function nextLife(state, town = 'town') {
    if (!state.life.ended || state.world.guild)
        return false;
    if (!state.world.towns.includes(town))
        return false;
    state.life = newLife(state.life.number + 1, town);
    return true;
}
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
function validActive(value, life, world) {
    if (value === null)
        return true;
    if (!record(value) || !integer(value.elapsed) || !integer(life.age) || value.elapsed > life.age
        || life.ended || world.guild)
        return false;
    if (typeof value.gatheringMonths !== 'number' || !Number.isFinite(value.gatheringMonths) || value.gatheringMonths < 0)
        return false;
    const finite = typeof value.months === 'number' && Number.isFinite(value.months) && value.months > value.elapsed
        && value.gatheringMonths < value.months;
    if (value.id === 'travel') {
        return finite && typeof value.destination === 'string'
            && exits[life.place].includes(value.destination);
    }
    if (typeof value.id !== 'string' || !Object.hasOwn(activities, value.id))
        return false;
    const id = value.id;
    const action = activities[id];
    if (action.place !== life.place)
        return false;
    if (life.done.includes(id))
        return false;
    if (id === 'bridge' && (world.bridge === bridgeStages.length || !world.wolfCleared))
        return false;
    if (id === 'wolf' && world.wolfCleared)
        return false;
    if (id === 'spear' && life.tools.includes('spear'))
        return false;
    if (id === 'axe' && (life.tools.includes('axe') || Number(life.coins) < workshop.axePrice))
        return false;
    if (id === 'hall' && (Number(life.coins) < hallCost || Number(life.standing) < standingRequired))
        return false;
    if (action.kind === 'training') {
        if (!integer(value.trainingRate) || value.trainingRate < skillXPPerMonth || value.trainingRate > trainingSpeed(6))
            return false;
        return value.target === undefined ? value.months === null : finite && integer(value.target) && value.target <= skillCap;
    }
    return finite;
}
export function restore(value) {
    if (!record(value) || !record(value.world) || !record(value.life))
        return null;
    const { world, life } = value;
    if (value.version === 1 || value.version === 2) {
        if (!list(world.discoveries, ['timber', 'tracks', 'ferry']) || !Array.isArray(world.discoveries)
            || !list(world.tools, ['axe', 'spear']) || !record(life.xp) || !Array.isArray(life.done))
            return null;
        const active = record(life.active) ? {
            ...life.active,
            gatheringMonths: value.version === 1 ? 0 : life.active.gatheringMonths,
            trainingRate: typeof life.active.id === 'string' && Object.hasOwn(activities, life.active.id)
                && activities[life.active.id].kind === 'training' ? skillXPPerMonth : undefined,
        } : life.active;
        const { timber: _stock, ...currentLife } = life;
        const { tools, discoveries, ...currentWorld } = world;
        const done = new Set(life.done);
        if (discoveries.includes('tracks'))
            done.add('tracks');
        return restore({
            version: 3,
            world: { ...currentWorld, discoveries: discoveries.filter(id => id !== 'tracks') },
            life: { ...currentLife, tools, done: [...done], xp: { ...life.xp, fieldcraft: 0, stewardship: 0 }, active },
        });
    }
    if (value.version === 3) {
        if (!Array.isArray(world.discoveries) || !list(world.discoveries, ['timber', 'ferry'])
            || !Array.isArray(life.done) || !record(life.xp))
            return null;
        const oldXP = life.xp;
        if (!skillIds.every(skill => integer(oldXP[skill])))
            return null;
        const xp = Object.fromEntries(skillIds.map(skill => [skill, Math.min(xpCap, Number(oldXP[skill]))]));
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
        return restore({
            version: 4,
            world: { ...world, discoveries: world.discoveries.filter(id => id === 'ferry'), towns: visitedCity ? [...birthTowns] : ['town'] },
            life: { ...life, xp, done: [...done], active },
        });
    }
    if (value.version !== 4 || !list(world.discoveries, ['ferry']) || !list(world.towns, birthTowns)
        || !Array.isArray(world.towns) || !world.towns.includes('town') || !list(life.tools, ['axe', 'spear'])
        || !integer(world.bridge) || world.bridge > bridgeStages.length
        || typeof world.wolfCleared !== 'boolean' || typeof world.guild !== 'boolean')
        return null;
    if (!integer(life.number) || life.number < 1 || !integer(life.age) || life.age > budget
        || typeof life.place !== 'string' || !Object.hasOwn(exits, life.place)
        || !integer(life.coins) || !integer(life.standing)
        || !record(life.xp) || typeof life.ended !== 'boolean' || !list(life.done, Object.keys(activities)))
        return null;
    if (life.age === budget && !life.ended && !world.guild)
        return null;
    const { xp } = life;
    if (!skillIds.every(skill => integer(xp[skill]) && Number(xp[skill]) <= xpCap))
        return null;
    if (!validActive(life.active, life, world))
        return null;
    return value;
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
        state.world.guild = true;
        state.world.bridge = bridgeStages.length;
        state.world.wolfCleared = true;
        state.world.towns.push('city');
        state.life.place = 'city';
    }
    return state;
}
