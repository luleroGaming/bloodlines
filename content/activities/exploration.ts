import type { Activity, Gate } from '../../src/game/model.js';
import { attributeFactor, known, level } from './shared.js';

const sight = (
  title: string,
  effort: number,
  distance: number,
  tier: number,
  benefit: string,
  gate?: Gate[],
): Activity => ({
  title,
  benefit,
  group: 'territory',
  progress: 'site',
  effort: () => effort,
  tier,
  visibleFrom: tier,
  gate,
  modes: {
    E: (c) => ({
      speed: 4 * attributeFactor(c, 'END', 'INT') * distance * (c.has('trail') ? 1.2 : 1),
      use: { stamina: 28 },
      xp: { END: 2, INT: 2 },
    }),
  },
});

export const explorationActivities: Record<string, Activity> = {
  'spring.site': sight('Spring', 40, 1, 0, 'Tap spring → life +1 yr.'),
  'forest.deep': {
    ...sight('Deep woods', 1250, 0.8, 0, 'Wood +70% · unlock boar', [known('clearing')]),
    projectFlow: true,
  },
  'orchard.site': sight('Old orchard', 70, 0.9, 0, 'Restore → base farm pay +30%'),
  clearing: sight('Clearing', 80, 0.8, 0, 'Unlock deep woods and trail'),
  quarry: {
    ...sight('Hillside', 100, 0.7, 0, 'Beat guard → stone ×2, mason', [level('farm.village')]),
    reveal: (c) => c.level('farm.village') >= 1,
  },
  marsh: sight('Marsh', 110, 0.7, 1, 'Beat beast → herbs for clinic.'),
  relay: sight('Outpost ruins', 100, 0.75, 1, 'Archives → study hall for INT'),
  pass: sight('Pass', 160, 0.6, 2, 'Win → ore, trade +15%, settlers'),
  oldroad: sight('Old road', 150, 0.6, 2, 'Welcome network → more settlers'),
  rampart: sight('Wall ruins', 220, 0.55, 3, 'Beat guard → more ore.'),
};
