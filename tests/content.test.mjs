import { test } from 'node:test';
import assert from 'node:assert/strict';
import { village } from '../dist/content/village.js';
import { canEquip, equip, start } from '../dist/src/game/commands.js';
import { newWorld, finishLife } from '../dist/src/game/state.js';

test('Every prerequisite, source and unlock points to authored content', () => {
  const { activities, residents, encounters, workers, resources, defaults } = village;
  const known = new Set([...Object.keys(activities), ...Object.keys(residents)]);
  for (const battle of Object.values(encounters)) {
    if (battle.site) assert.equal(activities[battle.site]?.progress, 'site', battle.title);
    if (battle.unlock) known.add(battle.unlock);
  }
  for (const [id, resident] of Object.entries(residents)) {
    for (const gate of resident.gate) {
      if (gate.prerequisite) assert(known.has(gate.prerequisite), id + ' needs ' + gate.prerequisite);
    }
  }
  for (const [id, a] of Object.entries(activities)) {
    for (const mode of Object.keys(a.modeGate ?? {})) assert(a.modes[mode], id);
    for (const gate of [...(a.gate ?? []), ...Object.values(a.modeGate ?? {}).flat()]) {
      if (gate.prerequisite) assert(known.has(gate.prerequisite), id + ' needs ' + gate.prerequisite);
    }
    if (a.worker) assert(workers[a.worker], id);
    if (a.grantsItem) assert(activities[a.grantsItem]?.equipment, id);
  }
  for (const [material, id] of Object.entries(defaults)) assert.equal(activities[id].output, material);
  for (const node of Object.values(resources).flat()) if (node.id) assert(known.has(node.id), node.id);
  for (const id of Object.keys(village.lifespan.bonuses)) assert.equal(activities[id]?.progress, 'city', id);
});

test('Equipment controls and commands agree during work and after death', () => {
  const s = newWorld(village);
  s.life.owned.push('axe');
  assert(canEquip(village, s, 'axe'));
  assert(equip(village, s, 'axe'));
  assert(start(village, s, 'home'));
  assert(!canEquip(village, s, 'axe'));
  assert(!equip(village, s, 'axe'));
  finishLife(s);
  assert(!canEquip(village, s, 'axe'));
  assert(!equip(village, s, 'axe'));
});
