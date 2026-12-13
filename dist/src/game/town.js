import { recordNotice, context, capacity } from './state.js';
import { migration } from '../../content/progression.js';
export function refreshGuild(def, state) {
    const guild = Object.values(def.activities).find(a => a.guild);
    if (guild && !state.city.guildAllowed && state.city.population >= def.guildPopulation && state.city.tier >= (guild.tier ?? 0) &&
        (guild.gate ?? []).every(gate => gate.test(context(def, state)))) {
        state.city.guildAllowed = true;
        recordNotice(state, 'Guild unlocked.');
    }
}
export function demographicTick(def, state, rng) {
    const city = state.city, limit = capacity(def, state).total, c = context(def, state);
    const stochastic = (n) => Math.floor(n) + (rng() < n % 1 ? 1 : 0);
    const rates = def.migration(c), before = city.population;
    const deaths = Math.min(before, stochastic(before * rates.death));
    const departures = Math.min(before - deaths, stochastic(Math.max(0, before - limit) * rates.departure));
    city.population -= deaths + departures;
    const room = Math.max(0, limit - city.population);
    let arrivals = Math.min(room, stochastic(Math.max(0, limit - before) * rates.arrival));
    city.arrivals = room && !arrivals ? city.arrivals + 1 : 0;
    if (room && city.arrivals >= migration.guaranteedArrival) {
        arrivals = 1;
        city.arrivals = 0;
    }
    city.population += arrivals;
    for (const [id, resident] of Object.entries(def.residents)) {
        if (city.unlocks.includes(id) || !resident.gate.every(gate => gate.test(context(def, state))))
            continue;
        city.eligible[id] = (city.eligible[id] ?? 0) + 1;
        if (city.eligible[id] >= migration.guaranteedResident || rng() < migration.residentChance) {
            city.unlocks.push(id);
            recordNotice(state, resident.title + ' arrived.');
        }
    }
}
