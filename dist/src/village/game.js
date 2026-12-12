import { allocate } from './flows.js';
import { attributes, materials, saveVersion } from './model.js';
const eps = 1e-8;
export const factor = (level) => 1 + .08 * (level - 1);
export const threshold = (level) => 10 * level * (level - 1);
export const attributeLevel = (xp) => Math.floor((1 + Math.sqrt(1 + 4 * (xp + eps) / 10)) / 2);
const levels = (state, id) => state.city.levels[id] ?? 0;
function newLife(number, rng) {
    let modifier = 1;
    for (let attempt = 0; attempt < 16; attempt++) {
        const sample = 1 + .1 * Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, rng()))) * Math.cos(2 * Math.PI * rng());
        if (sample >= .75 && sample <= 1.25) {
            modifier = sample;
            break;
        }
    }
    return { number, age: 192, modifier, xp: { STR: 0, DEX: 0, END: 0, INT: 0, CHA: 0 }, owned: [], workers: [], equipped: {}, touched: [], progress: {},
        cooldown: {}, hunt: null, combat: null, recovery: null, ended: false };
}
export function newWorld(def, rng = Math.random) {
    return { version: saveVersion, city: { time: 0, month: 0, population: 8, tier: 0, levels: {}, progress: {}, unlocks: [], eligible: {},
            arrivals: 0, mastery: {}, guildAllowed: false, finished: false }, life: newLife(1, rng),
        support: { ...def.defaults }, active: null, sequence: [], sequenceIndex: null, notice: '' };
}
export function context(def, state) {
    const has = (id) => levels(state, id) > 0 || state.city.unlocks.includes(id);
    return { level: id => levels(state, id), has, population: state.city.population, tier: state.city.tier,
        attr: id => attributeLevel(state.life.xp[id]), hunt: state.life.recovery ? null : state.life.hunt,
        fields: Object.entries(def.activities).reduce((sum, [id, a]) => sum + (a.capacity?.kind === 'food' ? levels(state, id) : 0), 0),
        quality: id => (def.resources[id] ?? []).reduce((sum, node) => sum + (!node.id || has(node.id) ? node.quality : 0), 0),
        tool: effect => {
            for (const id of Object.values(state.life.equipped)) {
                const item = def.activities[id]?.equipment;
                if (item && (typeof item.effect === 'string' ? item.effect === effect : item.effect.includes(effect)))
                    return item.amount;
            }
            return 1;
        } };
}
export function capacity(def, state) {
    let housing = 10, food = 10;
    for (const [id, a] of Object.entries(def.activities)) {
        if (a.capacity?.kind === 'housing')
            housing += a.capacity.amount * levels(state, id);
        if (a.capacity?.kind === 'food')
            food += a.capacity.amount * levels(state, id);
    }
    return { housing, food, total: Math.min(housing, food) };
}
export const lifeEstimate = (def, state) => 192 + 12 * def.lifespan(context(def, state));
export const mastery = (state, id) => state.city.mastery[id] ?? 0;
function progressSlot(state, id, a, mode) {
    const progress = a.progress === 'city' ? state.city.progress : state.life.progress;
    const key = a.progress === 'recruitment' ? id + '.' + mode : id;
    return { progress, key };
}
export function progressOf(state, id, a, mode) {
    const { progress, key } = progressSlot(state, id, a, mode);
    return progress[key] ?? 0;
}
export function workerOutput(def, state) {
    return state.life.workers.reduce((sum, id) => sum + def.workers[id].quality, 0);
}
const effortFor = (state, id, a) => a.effort?.(levels(state, id) + 1);
function blocked(def, state, id, mode, c = context(def, state)) {
    const a = def.activities[id];
    if (!a || !a.modes[mode])
        return 'Méthode indisponible.';
    if (a.guild && !state.city.guildAllowed)
        return 'Autorisation requise. Population cible : ' + def.guildPopulation + '.';
    if ((a.tier ?? 0) > c.tier)
        return 'Développez le territoire.';
    if (a.progress === 'item' && state.life.owned.includes(a.grantsItem ?? id))
        return 'Objet déjà acquis.';
    if (a.worker && state.life.workers.includes(a.worker))
        return 'Ouvrier déjà recruté.';
    if (a.progress && a.progress !== 'item' && a.progress !== 'recruitment' && levels(state, id) >= (a.max?.(c.tier) ?? 1))
        return 'Plafond atteint.';
    return a.gate?.find(gate => !gate.test(c))?.hint ?? a.modeGate?.[mode]?.find(gate => !gate.test(c))?.hint ?? '';
}
export function availableModes(def, state, id) {
    const activity = def.activities[id];
    const c = context(def, state);
    return Object.keys(activity?.modes ?? {}).filter(mode => !blocked(def, state, id, mode, c));
}
export function productionAttributes(def, state, id, mode) {
    const c = context(def, state), activity = def.activities[id];
    const profile = activity?.modes[mode];
    if (!profile || blocked(def, state, id, mode, c))
        return [];
    const base = profile(c);
    const output = activity.output;
    return attributes.filter(attribute => {
        const improved = profile({ ...c, attr: key => c.attr(key) + (key === attribute ? 1 : 0) });
        return (improved.speed ?? 0) > (base.speed ?? 0)
            || (output !== undefined && (improved.make?.[output] ?? 0) > (base.make?.[output] ?? 0));
    });
}
function normalized(raw, c) {
    const use = { ...raw.use }, make = { ...raw.make };
    if (use.stamina)
        use.stamina /= factor(c.attr('END'));
    for (const id of materials) {
        if (raw.perStep?.[id])
            use[id] = (use[id] ?? 0) + (raw.speed ?? 0) * raw.perStep[id];
        if (raw.makePerStep?.[id])
            make[id] = (make[id] ?? 0) + (raw.speed ?? 0) * raw.makePerStep[id];
    }
    return { ...raw, use, make };
}
export function quote(def, state, id, mode = 'P', crew = workerOutput(def, state)) {
    const c = context(def, state), action = def.activities[id];
    const reason = blocked(def, state, id, mode, c);
    if (reason)
        return { reason };
    const profile = action.modes[mode](c);
    const main = normalized(action.progress === 'city' && profile.speed !== undefined ? { ...profile, speed: profile.speed + crew } : profile, c);
    const candidates = {};
    for (const resource of materials) {
        const support = state.support[resource], a = support && def.activities[support];
        if (a && a.output === resource && !blocked(def, state, support, 'P', c))
            candidates[resource] = normalized(a.modes.P(c), c);
    }
    const weights = allocate(main, candidates);
    if (!weights)
        return { reason: 'Soutiens non viables : vérifiez les méthodes sélectionnées.' };
    const xp = {};
    const parts = [{ id, weight: weights.main }];
    let net = 0;
    for (const resource of materials) {
        const weight = weights.supports[resource];
        if (weight)
            parts.push({ id: state.support[resource], weight });
    }
    for (const part of parts) {
        const profile = part.id === id ? main : normalized(def.activities[part.id].modes.P(c), c);
        net += ((profile.make.stamina ?? 0) - (profile.use.stamina ?? 0)) * part.weight;
        for (const attr of attributes)
            xp[attr] = (xp[attr] ?? 0) + (profile.xp?.[attr] ?? 0) * part.weight;
    }
    const effort = effortFor(state, id, action);
    const speed = (main.speed ?? 0) * weights.main;
    return { reason: '', parts, xp, speed, effort,
        months: effort === undefined ? null : Math.max(0, effort - progressOf(state, id, action, mode)) / speed, net, make: main.make };
}
export function viewActions(def, state) {
    const c = context(def, state);
    return Object.entries(def.activities).filter(([id, a]) => {
        if (a.guild)
            return true;
        if ((a.visibleFrom ?? ((a.tier ?? 0) - 1)) > state.city.tier || a.reveal && !a.reveal(c))
            return false;
        if (a.gate?.some(gate => {
            const prerequisite = gate.prerequisite;
            if (!prerequisite || gate.test(c))
                return false;
            const required = def.activities[prerequisite];
            if (!required)
                return !c.has(prerequisite);
            return !!(required.reveal && !required.reveal(c)
                || (required.visibleFrom ?? ((required.tier ?? 0) - 1)) > c.tier
                || !Object.keys(required.modes).some(mode => !blocked(def, state, prerequisite, mode, c)));
        }))
            return false;
        if (a.worker)
            return !state.life.workers.includes(a.worker);
        return a.progress === 'item' ? !state.life.owned.includes(a.grantsItem ?? id)
            : !a.progress || levels(state, id) < (a.max?.(c.tier) ?? 1);
    }).map(([id, a]) => {
        const mode = availableModes(def, state, id)[0] ?? Object.keys(a.modes)[0];
        return { id, title: a.title, group: a.group, mode, reason: blocked(def, state, id, mode, c) };
    });
}
export function start(def, state, id, mode = 'P', options = {}) {
    if (state.life.ended || state.city.finished || state.life.combat || state.life.recovery)
        return false;
    const plan = quote(def, state, id, mode);
    if (plan.reason) {
        state.notice = plan.reason;
        return false;
    }
    if (options.target && (def.activities[id].effort || !def.activities[id].modes[mode](context(def, state)).xp?.[options.target.attribute]
        || !Number.isInteger(options.target.level) || mastery(state, id) < 12 || options.target.level <= attributeLevel(state.life.xp[options.target.attribute])
        || (mastery(state, id) < 36 && options.target.level !== attributeLevel(state.life.xp[options.target.attribute]) + 1)))
        return false;
    const maximum = def.activities[id].max?.(state.city.tier);
    if (options.repeat !== undefined && (mastery(state, id) < 36 || maximum === undefined || !Number.isInteger(options.repeat)
        || options.repeat <= levels(state, id) || options.repeat > maximum))
        return false;
    state.active = { id, mode, ...options };
    state.notice = '';
    return true;
}
export function beginLife(def, state, rng = Math.random) {
    if (!state.life.ended || state.city.finished)
        return false;
    state.life = newLife(state.life.number + 1, rng);
    state.support = { ...def.defaults };
    state.notice = '';
    return true;
}
export function finishLife(state) {
    for (const id of state.life.touched)
        if (state.city.progress[id])
            state.city.progress[id] *= .5;
    state.life.touched = [];
    state.life.workers = [];
    state.life.ended = true;
    state.life.combat = null;
    state.life.recovery = null;
    state.active = null;
    state.sequenceIndex = null;
    state.notice = 'Cette vie est terminée. Les réalisations de la ville subsistent.';
}
function refreshGuild(def, state) {
    const guild = Object.values(def.activities).find(a => a.guild);
    if (guild && state.city.population >= def.guildPopulation && state.city.tier >= (guild.tier ?? 0) &&
        (guild.gate ?? []).every(gate => gate.test(context(def, state))))
        state.city.guildAllowed = true;
}
function demographicTick(def, state, rng) {
    const city = state.city, limit = capacity(def, state).total, c = context(def, state);
    const stochastic = (n) => Math.floor(n) + (rng() < n % 1 ? 1 : 0);
    const rates = def.migration(c), before = city.population;
    const deaths = Math.min(before, stochastic(before * rates.death));
    const departures = Math.min(before - deaths, stochastic(Math.max(0, before - limit) * rates.departure));
    city.population -= deaths + departures;
    const room = Math.max(0, limit - city.population);
    let arrivals = Math.min(room, stochastic(Math.max(0, limit - before) * rates.arrival));
    city.arrivals = room && !arrivals ? city.arrivals + 1 : 0;
    if (room && city.arrivals >= 6) {
        arrivals = 1;
        city.arrivals = 0;
    }
    city.population += arrivals;
    for (const [id, resident] of Object.entries(def.residents)) {
        if (city.unlocks.includes(id) || !resident.gate.every(gate => gate.test(context(def, state))))
            continue;
        city.eligible[id] = (city.eligible[id] ?? 0) + 1;
        if (city.eligible[id] >= 24 || rng() < .15) {
            city.unlocks.push(id);
            state.notice = resident.title + ' est arrivé.';
        }
    }
}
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
        state.life.touched = state.life.touched.filter(key => key !== id);
    }
    if (a.opensTier)
        state.city.tier = Math.max(state.city.tier, a.opensTier);
    if (a.guild)
        state.city.finished = true;
    state.active = null;
    state.notice = 'Terminé : ' + a.title + '.';
}
function startStep(def, state, step) {
    const previous = state.support;
    if (step.support)
        state.support = { ...step.support };
    const { id, mode, target, repeat } = step;
    if (start(def, state, id, mode, { target, repeat }))
        return true;
    state.support = previous;
    state.notice = 'Séquence en pause. ' + (state.notice || 'Vérifiez les conditions de la prochaine étape.');
    return false;
}
export function runSequence(def, state) {
    if (!state.sequence.length || state.active)
        return false;
    if (!startStep(def, state, state.sequence[0]))
        return false;
    state.sequenceIndex = 0;
    return true;
}
function advanceSequence(def, state) {
    if (state.sequenceIndex === null)
        return;
    const index = state.sequenceIndex + 1, choice = state.sequence[index];
    state.sequenceIndex = null;
    if (choice && !state.city.finished && startStep(def, state, choice))
        state.sequenceIndex = index;
}
export function advance(def, state, months, rng = Math.random) {
    let left = months;
    while (left > eps && !state.life.ended && !state.city.finished && !state.life.combat && (state.active || state.life.recovery)) {
        const active = state.active, recovery = state.life.recovery;
        const recoverySource = recovery && recovery.remaining > eps ? state.support.stamina : undefined;
        const plan = recoverySource ? quote(def, state, recoverySource) : active ? quote(def, state, active.id, active.mode) : null;
        if (plan?.reason || recovery && recovery.remaining > eps && (!plan || !(plan.net > eps))) {
            state.active = null;
            state.sequenceIndex = null;
            state.notice = plan?.reason || 'Choisissez une méthode de repos viable.';
            break;
        }
        const ageAt = 192 + (lifeEstimate(def, state) - 192) * state.life.modifier;
        const levelAt = Math.min(...attributes.map(id => {
            const rate = plan?.xp?.[id] ?? 0;
            return rate ? (threshold(attributeLevel(state.life.xp[id]) + 1) - state.life.xp[id]) / rate : Infinity;
        }));
        const endAt = recovery ? (recovery.remaining > eps ? recovery.remaining / plan.net : Math.max(0, recovery.until - state.city.time))
            : plan?.months ?? Infinity;
        const dt = Math.max(0, Math.min(left, state.city.month + 1 - state.city.time, ageAt - state.life.age, levelAt, endAt));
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
                state.notice = 'Rétablissement terminé.';
            }
        }
        else if (active && endAt <= dt + eps)
            complete(def, state, active);
        else if (active?.target && attributeLevel(state.life.xp[active.target.attribute]) >= active.target.level) {
            state.active = null;
            state.notice = 'Niveau cible atteint.';
        }
        if (state.city.finished)
            break;
        if (state.city.time + eps >= state.city.month + 1) {
            state.city.month++;
            demographicTick(def, state, rng);
        }
        refreshGuild(def, state);
        if (state.life.age + eps >= 192 + (lifeEstimate(def, state) - 192) * state.life.modifier)
            finishLife(state);
        if (active && !state.active && !state.life.ended) {
            if (!(active.repeat && levels(state, active.id) < active.repeat && start(def, state, active.id, active.mode, { repeat: active.repeat }))) {
                advanceSequence(def, state);
            }
        }
        if (dt <= eps && endAt > eps)
            break;
    }
    return months - left;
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
export function heroFighter(def, state) {
    const c = context(def, state);
    const hp = 16 + 2 * c.attr('END');
    const equipment = (slot) => def.activities[state.life.equipped[slot] ?? '']?.equipment?.amount ?? 0;
    return { hp, max: hp, damage: Math.floor(2 + .6 * c.attr('STR')) + equipment('weapon'),
        accuracy: Math.min(.95, Math.max(.05, .15 + .055 * c.attr('DEX'))), armor: equipment('armor') };
}
export function encounter(def, state, id) {
    const e = def.encounters[id], c = context(def, state);
    if (!e || state.city.finished || state.life.ended || state.life.combat || state.life.recovery
        || (e.site && !c.has(e.site)) || (e.unlock && c.has(e.unlock)) || (state.life.cooldown[id] ?? 0) > state.city.time + eps)
        return false;
    state.life.combat = { id, hero: heroFighter(def, state),
        enemy: { hp: e.hp, max: e.hp, damage: e.damage, accuracy: e.accuracy, armor: e.armor }, turn: 'hero', rounds: 0, events: [] };
    state.active = null;
    state.sequenceIndex = null;
    return true;
}
function resolveCombat(def, state, combat, won) {
    const e = def.encounters[combat.id], c = context(def, state), lost = combat.hero.max - combat.hero.hp;
    state.life.combat = null;
    if (won && e.unlock)
        state.city.unlocks.push(e.unlock);
    else
        state.life.cooldown[combat.id] = state.city.time + 1;
    if (e.hunt)
        state.life.hunt = won ? { speed: 60 / (3 + combat.rounds), recovery: lost, effort: 12 / factor(c.attr('END')) } : null;
    if (!won && combat.hero.hp === 0 && e.lethal) {
        finishLife(state);
        state.notice = 'Mort au combat : ' + e.title + '.';
        return;
    }
    if (lost > 0) {
        const relief = def.recoveryFactor(c);
        state.life.recovery = { remaining: lost * relief, until: state.city.time + (combat.hero.hp === 0 ? 24 : lost / combat.hero.max >= .75 ? 6 : 0) * relief };
    }
    state.notice = (won ? 'Victoire : ' : combat.hero.hp === 0 ? 'Mis hors combat : ' : 'Retraite : ') + e.title + '.' + (lost > 0 ? ' Rétablissement nécessaire.' : '');
    refreshGuild(def, state);
}
export function retreat(def, state) {
    const combat = state.life.combat;
    if (combat)
        resolveCombat(def, state, combat, false);
}
export function attack(def, state, rng = Math.random) {
    const combat = state.life.combat;
    if (!combat)
        return;
    const hero = combat.turn === 'hero';
    const from = hero ? combat.hero : combat.enemy, to = hero ? combat.enemy : combat.hero;
    if (hero)
        combat.rounds++;
    const damage = rng() < from.accuracy ? Math.max(1, from.damage - to.armor) : 0;
    to.hp = Math.max(0, to.hp - damage);
    combat.events.push((hero ? 'Héros' : 'Adversaire') + (damage ? ' inflige ' + damage + ' dégâts.' : ' manque son attaque.'));
    if (combat.events.length > 12)
        combat.events.shift();
    if (!to.hp)
        resolveCombat(def, state, combat, hero);
    else
        combat.turn = hero ? 'enemy' : 'hero';
}
