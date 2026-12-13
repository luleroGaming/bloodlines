import type { Attribute, Context, Gate } from '../../src/game/model.js';

import { factor } from '../progression.js';

export const level = (id: string, n = 1): Gate => ({
  prerequisite: id,
  level: n,
  test: (c) => c.level(id) >= n,
});
export const known = (id: string): Gate => ({ prerequisite: id, test: (c) => c.has(id) });
export const pop = (n: number): Gate => ({ test: (c) => c.population >= n, hint: n + ' people' });
export const stat = (id: Attribute, n: number): Gate => ({
  test: (c) => c.attr(id) >= n,
  hint: id + ' ' + n,
});
export const attributeFactor = (c: Context, ...ids: Attribute[]) =>
  ids.reduce((sum, id) => sum + factor(c.attr(id)), 0) / ids.length;
export const workshop = (c: Context) => 1 + 0.25 * c.level('workshop');
