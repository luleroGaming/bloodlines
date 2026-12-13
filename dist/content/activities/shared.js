import { factor } from '../progression.js';
export const level = (id, n = 1) => ({
    prerequisite: id,
    level: n,
    test: (c) => c.level(id) >= n,
});
export const known = (id) => ({ prerequisite: id, test: (c) => c.has(id) });
export const pop = (n) => ({ test: (c) => c.population >= n, hint: n + ' people' });
export const stat = (id, n) => ({
    test: (c) => c.attr(id) >= n,
    hint: id + ' ' + n,
});
export const attributeFactor = (c, ...ids) => ids.reduce((sum, id) => sum + factor(c.attr(id)), 0) / ids.length;
export const workshop = (c) => 1 + 0.25 * c.level('workshop');
