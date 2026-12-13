import type { Activity, Context, Gate, Material, Profile } from '../../src/game/model.js';
import { attributeFactor, known, level, stat } from './shared.js';

const home = (c: Context) => 1 + 0.2 * c.level('home');
const timber = (c: Context) =>
  c.quality('wood') * (c.has('woodshed') ? 1.15 : 1) * (c.has('trail') ? 1.1 : 1);
const flow = (
  title: string,
  output: Material,
  profile: (c: Context) => Profile,
  gate?: Gate[],
): Activity => ({
  title,
  group: 'work',
  output,
  gate,
  reveal: gate ? (c) => gate.every((req) => req.test(c)) : undefined,
  modes: { P: profile },
});

export const workActivities: Record<string, Activity> = {
  'rest.home': flow('Sleep at home', 'stamina', (c) => ({ make: { stamina: 120 * home(c) } })),
  'rest.inn': flow('Rest at inn', 'stamina', () => ({ make: { stamina: 240 }, use: { gold: 24 } }), [
    known('inn'),
  ]),
  'job.manual': flow('Manual labor', 'gold', (c) => ({
    make: { gold: 60 * attributeFactor(c, 'STR') * (1 + 0.15 * c.level('workshop')) },
    use: { stamina: 30 },
    xp: { STR: 3, END: 1 },
  })),
  'job.farm': flow('Farm work', 'gold', (c) => ({
    make: { gold: 65 * attributeFactor(c, 'END') * (1 + 0.025 * c.fields + (c.has('orchard') ? 0.3 : 0)) },
    use: { stamina: 25 },
    xp: { END: 3, STR: 1 },
  })),
  'job.craft': flow(
    'Craft goods',
    'gold',
    (c) => ({
      make: { gold: 80 * attributeFactor(c, 'DEX') * (1 + 0.15 * c.level('workshop')) },
      use: { stamina: 25 },
      xp: { DEX: 3, INT: 1 },
    }),
    [level('workshop')],
  ),
  'job.carpentry': flow(
    'Carpentry',
    'gold',
    (c) => ({
      make: { gold: 100 * attributeFactor(c, 'DEX') * (1 + 0.2 * c.level('workshop')) },
      use: { stamina: 28 },
      xp: { DEX: 4 },
    }),
    [known('carpentry')],
  ),
  'job.trade': flow(
    'Local trade',
    'gold',
    (c) => ({
      make: { gold: 120 * attributeFactor(c, 'INT', 'CHA') * (c.has('pass.secured') ? 1.15 : 1) },
      use: { stamina: 20 },
      xp: { CHA: 3, INT: 2 },
    }),
    [known('market')],
  ),
  'job.accounts': flow(
    'Keep books',
    'gold',
    (c) => ({
      make: { gold: 140 * attributeFactor(c, 'INT') * (1 + 0.15 * c.level('archive')) },
      use: { stamina: 12 },
      xp: { INT: 4 },
    }),
    [level('archive', 2)],
  ),
  'job.wholesale': flow(
    'Wholesale',
    'gold',
    (c) => ({
      make: { gold: 240 * attributeFactor(c, 'INT', 'CHA') * (c.has('pass.secured') ? 1.15 : 1) },
      use: { stamina: 24 },
      xp: { CHA: 4, INT: 2 },
    }),
    [known('halls')],
  ),
  'job.organize': flow(
    'Manage builds',
    'gold',
    (c) => ({
      make: { gold: 180 * attributeFactor(c, 'INT', 'CHA') * (1 + 0.1 * c.level('office')) },
      use: { stamina: 20 },
      xp: { CHA: 4, INT: 2 },
    }),
    [known('office')],
  ),
  'job.hunt': flow(
    'Hunt boar',
    'gold',
    (c) => ({
      speed: c.hunt!.speed,
      makePerStep: { gold: 20 },
      perStep: { stamina: 4 * c.hunt!.recovery },
      use: { stamina: c.hunt!.effort * attributeFactor(c, 'END') },
      xp: { STR: 2, DEX: 2, END: 1 },
    }),
    [{ test: (c) => !!c.hunt, hint: 'boar victory and recovery' }],
  ),
  'gather.wood': flow('Chop wood', 'wood', (c) => ({
    make: { wood: 60 * timber(c) * attributeFactor(c, 'STR', 'END') * c.tool('wood') },
    use: { stamina: 24 },
    xp: { STR: 2, END: 2 },
  })),
  'gather.stone': flow('Gather stone', 'stone', (c) => ({
    make: { stone: 40 * c.quality('stone') * attributeFactor(c, 'STR', 'END') * c.tool('stone') },
    use: { stamina: 30 },
    xp: { STR: 2, END: 1 },
  })),
  'gather.ore': flow(
    'Mine ore',
    'ore',
    (c) => ({
      make: { ore: 30 * c.quality('ore') * attributeFactor(c, 'STR', 'END') },
      use: { stamina: 35 },
      xp: { STR: 2, END: 2 },
    }),
    [{ test: (c) => c.quality('ore') > 0, hint: 'ore deposit' }],
  ),
  'gather.herb': flow(
    'Gather herbs',
    'herb',
    (c) => ({
      make: { herb: 20 * c.quality('herb') * attributeFactor(c, 'DEX', 'INT') },
      use: { stamina: 16 },
      xp: { DEX: 2, INT: 1 },
    }),
    [known('marsh.secured')],
  ),
  'buy.wood': flow('Buy wood', 'wood', () => ({ make: { wood: 120 }, use: { gold: 72 }, xp: { CHA: 1 } }), [
    known('market'),
  ]),
  'buy.stone': flow(
    'Buy stone',
    'stone',
    () => ({ make: { stone: 90 }, use: { gold: 90 }, xp: { CHA: 1 } }),
    [known('market'), known('quarry.secured')],
  ),
  'buy.ore': flow('Buy ore', 'ore', () => ({ make: { ore: 60 }, use: { gold: 120 }, xp: { CHA: 1 } }), [
    known('market'),
    known('forge'),
  ]),
  'buy.herb': flow('Buy herbs', 'herb', () => ({ make: { herb: 40 }, use: { gold: 60 }, xp: { CHA: 1 } }), [
    known('market'),
  ]),
  'make.metal': flow(
    'Smelt metal',
    'metal',
    (c) => ({
      make: { metal: 30 * attributeFactor(c, 'DEX') * (1 + 0.2 * c.level('forge')) },
      use: { ore: 60, wood: 20, stamina: 36 },
      xp: { DEX: 3, INT: 1 },
    }),
    [known('forge'), stat('DEX', 3)],
  ),
};
