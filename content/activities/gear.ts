import type { Activity, Context, Gate, Material, Rates } from '../../src/game/model.js';
import { attributeFactor, known, level, workshop } from './shared.js';

const kit = (
  title: string,
  n: number,
  bill: Rates,
  equipment: Activity['equipment'],
  gate: Gate[],
): Activity => ({
  title,
  group: 'craft',
  progress: 'item',
  effort: () => n,
  gate,
  equipment,
  reveal: (c) => gate.every((req) => req.test(c)),
  modes: {
    K: (c) => ({
      speed: 4 * attributeFactor(c, 'DEX', 'INT') * workshop(c) * c.tool('craft'),
      use: { stamina: 30 },
      perStep: Object.fromEntries(Object.entries(bill).map(([id, amount]) => [id, amount / n])),
      xp: { DEX: 3, INT: 1 },
    }),
  },
});
const items = {
  axe: kit('Stone axe', 40, { wood: 60, stone: 30 }, { slot: 'tool', effect: 'wood', amount: 1.25 }, [
    known('bench'),
  ]),
  basket: kit('Strong basket', 35, { wood: 50 }, { slot: 'tool', effect: 'stone', amount: 1.25 }, [
    known('bench'),
  ]),
  hammer: kit(
    'Builder’s hammer',
    55,
    { wood: 80, stone: 40 },
    { slot: 'tool', effect: 'build', amount: 1.2 },
    [known('workshop')],
  ),
  club: kit('Sturdy club', 45, { wood: 80 }, { slot: 'weapon', effect: 'damage', amount: 3 }, [
    known('workshop'),
  ]),
  shield: kit('Wood shield', 50, { wood: 100 }, { slot: 'armor', effect: 'armor', amount: 2 }, [
    known('workshop'),
  ]),
  precision: kit(
    'Fine tools',
    80,
    { wood: 100, stone: 60 },
    { slot: 'tool', effect: ['build', 'craft'], amount: 1.3 },
    [known('carpentry'), level('workshop', 2)],
  ),
  metalhammer: kit(
    'Metal hammer',
    100,
    { wood: 100, metal: 80 },
    { slot: 'tool', effect: 'build', amount: 1.5 },
    [known('forge')],
  ),
  metalweapon: kit(
    'Metal weapon',
    100,
    { wood: 50, metal: 100 },
    { slot: 'weapon', effect: 'damage', amount: 7 },
    [known('forge')],
  ),
  metalarmor: kit('Heavy armor', 120, { metal: 120 }, { slot: 'armor', effect: 'armor', amount: 5 }, [
    known('forge'),
  ]),
};
const itemPrices: Rates = { wood: 0.6, stone: 1, metal: 4 };
const itemPurchases = Object.fromEntries(
  Object.entries(items).map(([id, item]) => {
    const gate = [known('market'), ...(item.gate ?? [])];
    return [
      'buy.' + id,
      {
        title: 'Buy · ' + item.title,
        group: 'craft',
        progress: 'item',
        grantsItem: id,
        effort: () => 1,
        gate,
        reveal: (c: Context) => gate.every((rule) => rule.test(c)),
        modes: {
          F: (c: Context) => {
            const bill = item.modes.K!(c).perStep!;
            const gold = materialsPrice(bill) * item.effort!(1) * 1.5;
            return { speed: 4, perStep: { gold }, use: { stamina: 12 }, xp: { CHA: 1 } };
          },
        },
      } satisfies Activity,
    ];
  }),
);
function materialsPrice(bill: Rates) {
  return Object.entries(bill).reduce(
    (total, [id, amount]) => total + amount * (itemPrices[id as Material] ?? 0),
    0,
  );
}
export const gear = { ...items, ...itemPurchases };
