import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { run } from '../scripts/balance/run.mjs';
import { monthMs, attackMs } from '../dist/content/village.js';

const file = new URL('../temp/analysis/progression/data.js', import.meta.url);
const data = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf8').split('window.progression = ')[1].trim().slice(0, -1))
  : null;

test('The published timelines preserve command order, first uses and real time', { skip: !data }, () => {
  assert.equal(data.monthMs, monthMs);
  assert.equal(data.attackMs, attackMs);
  for (const route of data.routes) {
    const median = route.runs[Math.floor(route.runs.length / 2)];
    assert.equal(route.seed, median[0]);
    assert.equal(route.time, (route.months * monthMs + route.turns * attackMs) / 1000);
    const spent = Object.values(route.totals).reduce((a, b) => a + b, 0) + (route.turns * attackMs) / 1000;
    assert(Math.abs(route.time - spent) < 1e-5);
    const seen = new Set();
    let time = 0,
      commands = 0,
      life = 1;
    for (const [t, n, l, , , , kind, id] of route.events) {
      assert(t >= time && n >= commands && l >= life);
      const key = kind + '|' + id;
      assert(!seen.has(key), key);
      if (kind === 'Start') assert(seen.has('Open|' + id), id);
      if (kind === 'Fight') assert(seen.has('Encounter|' + id), id);
      seen.add(key);
      time = t;
      commands = n;
      life = l;
    }
    assert(seen.has('First|guild'));
    assert.equal(life, route.life);
    assert(Math.abs(time - route.time) < 0.001);
  }
});

test('Explorer reaches the guild and matches any published study', () => {
  const reference = data?.routes.find((r) => r.strategy === 'Explorer');
  const runNow = run('Explorer', reference?.seed ?? 108);
  assert.equal(runNow.phases.at(-1).name, 'Guild');
  if (!reference) return;
  assert(
    Math.abs(runNow.time - reference.time) < 1e-5,
    'Pacing changed. Run npm run balance and review temp/analysis/progression/README.md.',
  );
  assert.equal(runNow.life, reference.life);
  assert.equal(runNow.commands, reference.commands);
});
