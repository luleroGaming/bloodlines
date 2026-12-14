import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { village, monthMs, attackMs } from '../../dist/content/village.js';
import { founders } from './founders.mjs';
import { seeds } from './player.mjs';
import { run, strategies } from './run.mjs';

// Change only the cost curve after level I. Never edit the game's definitions.
const cheaper = {
  ...village,
  activities: Object.fromEntries(
    Object.entries(village.activities).map(([id, a]) => [
      id,
      a.capacity && a.tier === 0 ? { ...a, effort: (n) => a.effort(n) * (n === 1 ? 1 : 0.5) } : a,
    ]),
  ),
};
const experiments = [
  ['Early guard', { earlyGuard: true }],
  ['Half village repeats', { definition: cheaper }],
];

function cohort(route, options = {}) {
  return seeds.map((seed) => run(route, seed, options)).sort((a, b) => a.time - b.time);
}
const middle = (rows) => rows[Math.floor(rows.length / 2)];
const summaries = (rows) => rows.map((r) => [r.seed, r.time, r.life, r.phases[1].time]);
const routes = strategies.map((strategy) => {
  const runs = cohort(strategy);
  const reference = middle(runs);
  const { events, ...detail } = run(strategy, reference.seed, { detail: true });
  assert(Math.abs(reference.time - detail.time) < 1e-5 && reference.life === detail.life);
  assert(events.some((e) => e.id === 'guild' && e.kind === 'First'));
  console.log(strategy, reference.seed, reference.time);
  return {
    ...detail,
    runs: summaries(runs),
    events: events.map(({ time, commands, life, age, pop, region, kind, id, name }) => [
      Number(time.toFixed(3)),
      commands,
      life,
      Number(age.toFixed(2)),
      pop,
      region,
      kind,
      id,
      name,
    ]),
  };
});
const trials = experiments.map(([label, opts]) => {
  const runs = cohort('Explorer', opts);
  console.log(label, middle(runs).time);
  return { label, runs: summaries(runs) };
});
const data = { monthMs, attackMs, routes, trials, founders: founders() };
const output = new URL('../../temp/analysis/progression/', import.meta.url);
await mkdir(output, { recursive: true });
await writeFile(
  new URL('data.js', output),
  '// Generated with npm run balance. Event fields are defined in report.js.\nwindow.progression = ' +
    JSON.stringify(data).replaceAll('],[', '],\n[') +
    ';\n',
);
