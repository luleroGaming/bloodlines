import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionLabel, activityHint, timeShares } from '../dist/src/ui/presentation.js';
import { newWorld, capacity } from '../dist/src/game/state.js';
import { village } from '../dist/content/village.js';

test('Upgrade labels show next level, respecting caps and capacity gains', () => {
  const s = newWorld(village, () => 0.25);
  const label = (id) => actionLabel(village, s, id);
  assert.equal(label('home'), 'Home I');
  s.city.levels.home = 2;
  assert.equal(label('home'), 'Home III');
  s.city.levels.home = 3;
  assert.equal(label('home'), 'Home III');
  s.city.tier = 1;
  assert.equal(label('home'), 'Home IV');
  assert.equal(label('farm.plateau'), 'Plateau Farm I');
  assert.equal(activityHint('farm.plateau'), '+10 food');
  assert.equal(label('housing.plateau'), 'Plateau Housing I');
  assert.equal(activityHint('housing.plateau'), '+10 housing');
  assert.equal(label('bench'), 'Workbench');
  s.city.tier = 4;
  s.city.levels.home = 14;
  assert.equal(label('home'), 'Home XV');
  s.city.levels.training = 8;
  assert.equal(label('training'), 'Training ground IX');
});

test('Every non-production activity explains its benefit, including purchased gear', () => {
  for (const [id, a] of Object.entries(village.activities)) {
    if (!a.output) assert(activityHint(id), id);
    if (a.grantsItem) assert.equal(activityHint(id), activityHint(a.grantsItem));
  }
});

test('Time split rounds to whole percentages totaling 100', () => {
  const rows = timeShares(
    [0.5244, 0.1836, 0.1545, 0.0927, 0.0448].map((weight, i) => ({ weight, id: String(i) })),
  );
  assert.deepEqual(
    rows.map((row) => row.percent),
    [52, 18, 16, 9, 5],
  );
});
