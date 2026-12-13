import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../scripts/balance/run.mjs';
import { monthMs, attackMs } from '../dist/content/village.js';

const source = readFileSync(new URL('../docs/balance/data.js', import.meta.url), 'utf8');
const data = JSON.parse(source.split('window.progression = ')[1].trim().slice(0, -1));

test('The published timelines preserve command order, first uses and real time', () => {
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

test('The reference Explorer still reaches the guild at the published time', () => {
  const reference = data.routes.find((r) => r.strategy === 'Explorer');
  const runNow = run('Explorer', reference.seed);
  assert(
    Math.abs(runNow.time - reference.time) < 1e-5,
    'Pacing changed. Run npm run balance and review docs/Progression.md.',
  );
  assert.equal(runNow.life, reference.life);
  assert.equal(runNow.commands, reference.commands);
});
