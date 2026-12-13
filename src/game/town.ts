import { missingRequirements } from './eligibility.js';
import { recordNotice, context, capacity } from './state.js';
import { migration } from '../../content/progression.js';
import type { Definition, State } from './model.js';

export function refreshGuild(def: Definition, state: State) {
  if (state.city.guildAllowed || state.city.population < def.guildPopulation) return;
  const guild = Object.values(def.activities).find((a) => a.guild);
  if (guild && !missingRequirements(def, state, guild, context(def, state)).length) {
    state.city.guildAllowed = true;
    recordNotice(state, 'Guild unlocked.');
  }
}
export function demographicTick(def: Definition, state: State, rng: () => number) {
  const city = state.city,
    limit = capacity(def, state).total,
    c = context(def, state);
  const stochastic = (n: number) => Math.floor(n) + (rng() < n % 1 ? 1 : 0);
  const rates = def.migration(c),
    before = city.population;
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
  const afterMigration = context(def, state);
  for (const [id, resident] of Object.entries(def.residents)) {
    if (city.unlocks.includes(id) || !resident.gate.every((gate) => gate.test(afterMigration))) continue;
    city.eligible[id] = (city.eligible[id] ?? 0) + 1;
    if (city.eligible[id] >= migration.guaranteedResident || rng() < migration.residentChance) {
      city.unlocks.push(id);
      recordNotice(state, resident.title + ' arrived.');
    }
  }
}
