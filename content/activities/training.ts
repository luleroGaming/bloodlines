import type { Activity, Attribute, Context, Gate, Rates } from '../../src/game/model.js';
import { known, level } from './shared.js';

const training = (c: Context) => 1 + 0.25 * c.level('training');
const reading = (c: Context) => 1 + 0.25 * c.level('archive') + 0.15 * c.level('college');
export const trainingHints: Record<Attribute, string> = {
  STR: 'Build faster and hit harder',
  DEX: 'Build, craft and hit more often',
  END: 'More HP · less rest',
  INT: 'Explore and craft faster',
  CHA: 'Persuade and trade better',
};
const train = (
  title: string,
  id: Attribute,
  rate: (c: Context) => number,
  use: Rates,
  gate?: Gate[],
): Activity => ({
  title,
  group: 'training',
  benefit: trainingHints[id],
  gate,
  modes: { P: (c) => ({ use, xp: { [id]: rate(c) } }) },
});

export const trainingActivities: Record<string, Activity> = {
  'train.run': train('Run', 'END', (c) => 8 * training(c), { stamina: 24 }),
  'train.str': train('Lift', 'STR', (c) => 8 * training(c), { stamina: 24 }),
  'train.dex': train('Dexterity drills', 'DEX', (c) => 8 * training(c), { stamina: 24 }),
  'train.read': train('Read', 'INT', (c) => 8 * reading(c), { stamina: 12 }),
  'train.super.str': train('Coached strength', 'STR', (c) => 15 * training(c), { gold: 60, stamina: 30 }, [
    known('instructor'),
  ]),
  'train.super.dex': train('Coached dexterity', 'DEX', (c) => 15 * training(c), { gold: 60, stamina: 30 }, [
    known('instructor'),
  ]),
  'train.advanced.str': train(
    'Advanced strength',
    'STR',
    (c) => 22 * training(c),
    { gold: 100, stamina: 36 },
    [known('instructor'), level('training', 4)],
  ),
  'train.advanced.dex': train(
    'Advanced dexterity',
    'DEX',
    (c) => 22 * training(c),
    { gold: 100, stamina: 36 },
    [known('instructor'), level('training', 4)],
  ),
  'train.advanced.end': train(
    'Advanced endurance',
    'END',
    (c) => 22 * training(c),
    { gold: 100, stamina: 36 },
    [known('instructor'), level('training', 4)],
  ),
  'train.admin': train('Admin drills', 'CHA', (c) => 8 * reading(c), { stamina: 16 }, [known('communal')]),
  'train.study': train('Study at outpost', 'INT', (c) => 16 * reading(c), { stamina: 12 }, [known('study')]),
  'train.college.dex': train('College dexterity', 'DEX', (c) => 26 * reading(c), { gold: 120, stamina: 40 }, [
    known('college'),
  ]),
  'train.college.int': train('College study', 'INT', (c) => 26 * reading(c), { gold: 120, stamina: 40 }, [
    known('college'),
  ]),
};
