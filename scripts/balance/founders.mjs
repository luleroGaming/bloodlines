import assert from 'node:assert/strict';
import { village as d, monthMs } from '../../dist/content/village.js';
import { newWorld, nextLevel } from '../../dist/src/game/state.js';
import { start } from '../../dist/src/game/commands.js';
import { advance } from '../../dist/src/game/simulation.js';
import { random } from './player.mjs';

// Each entry represents one press of Start or +1 level.
const lift = { id: 'train.str', attribute: 'STR' };
const drill = { id: 'train.dex', attribute: 'DEX' };
const home = { id: 'home' };
const plans = [
  ['Home immediately', [home]],
  ['Lift once, Home', [lift, home]],
  ['Lift four times, Home', [...Array(4).fill(lift), home]],
  [
    'Four lifts and four drills, Workshop, Home',
    [...Array(4).fill(lift), ...Array(4).fill(drill), { id: 'workshop' }, home],
  ],
  [
    'Clear and explore Deep woods',
    [
      { id: 'clearing', mode: 'E' },
      { id: 'forest.deep', mode: 'E' },
    ],
  ],
];
export function founders() {
  const count = 100;
  return plans.map(([label, commands]) => {
    const times = [];
    for (let seed = 101; seed < 101 + count; seed++) {
      const rng = random(seed),
        s = newWorld(d, rng);
      for (const { id, mode = 'P', attribute } of commands) {
        if (s.life.ended) break;
        const opts = attribute ? { target: { attribute, level: nextLevel(s, attribute) } } : {};
        assert(start(d, s, id, mode, opts));
        advance(d, s, 1000, rng);
      }
      if (s.city.levels[commands.at(-1).id]) times.push((s.city.time * monthMs) / 1000);
    }
    return { label, count, finished: times.length, time: times[0] ?? null };
  });
}
