import { known, level, pop } from './activities/shared.js';
import { buildings, capacities } from './activities/buildings.js';
import { workers, recruitment } from './activities/recruitment.js';
import { explorationActivities } from './activities/exploration.js';
import { workActivities } from './activities/work.js';
import { trainingActivities } from './activities/training.js';
import { gear } from './activities/gear.js';
export const monthMs = 1000;
export const attackMs = 500;
const resident = (title, gate) => ({ title, gate });
export const village = {
    workers,
    guildPopulation: 30000,
    lifespan: {
        baseYears: 40,
        bonuses: {
            home: (c) => 1.5 * c.level('home'),
            spring: (c) => (c.has('spring') ? 1 : 0),
            water: (c) => (c.has('water') ? 2 : 0),
            sanitation: (c) => 2 * c.level('sanitation'),
        },
    },
    migration: (c) => ({
        arrival: 0.05 + (c.has('reception') ? 0.005 : 0) + (c.has('pass.secured') ? 0.005 : 0),
        departure: 0.05,
        death: 0.001 * (c.has('water') ? 0.8 : 1) * 0.9 ** c.level('sanitation'),
    }),
    recoveryFactor: (c) => 0.8 ** c.level('clinic'),
    defaults: {
        gold: 'job.manual',
        stamina: 'rest.home',
        wood: 'gather.wood',
        stone: 'gather.stone',
        ore: 'gather.ore',
        metal: 'make.metal',
        herb: 'gather.herb',
    },
    resources: {
        wood: [{ quality: 1 }, { id: 'forest.deep', quality: 0.7 }],
        stone: [{ quality: 1 }, { id: 'quarry.secured', quality: 1 }],
        ore: [
            { id: 'pass.secured', quality: 1 },
            { id: 'rampart.secured', quality: 1.5 },
        ],
        herb: [{ id: 'marsh.secured', quality: 1 }],
    },
    residents: {
        instructor: resident('Trainer', [pop(16), level('training', 2)]),
        carpenter: resident('Woodworker', [
            pop(18),
            { test: (c) => c.has('bench') || c.has('workshop'), hint: 'Workbench or Workshop I' },
        ]),
        merchant: resident('Trader', [pop(60), level('workshop')]),
        herbalist: resident('Herbalist', [pop(80), known('water')]),
        foreman: resident('Master builder', [pop(100), level('workshop', 2)]),
        scribe: resident('Scribe', [pop(250), known('communal')]),
    },
    encounters: {
        spar: { title: 'Spar', hp: 12, damage: 2, accuracy: 0.5, armor: 0, lethal: false },
        boar: {
            title: 'Boar',
            site: 'forest.deep',
            hp: 20,
            damage: 4,
            accuracy: 0.65,
            armor: 0,
            lethal: true,
            hunt: true,
        },
        guard: {
            title: 'Hill guard',
            site: 'quarry',
            hp: 24,
            damage: 8,
            accuracy: 0.75,
            armor: 0,
            lethal: true,
            unlock: 'quarry.secured',
        },
        beast: {
            title: 'Marsh beast',
            site: 'marsh',
            hp: 48,
            damage: 3,
            accuracy: 0.7,
            armor: 0,
            lethal: true,
            unlock: 'marsh.secured',
        },
        bandit: {
            title: 'Pass bandit',
            site: 'pass',
            hp: 30,
            damage: 9,
            accuracy: 0.9,
            armor: 3,
            lethal: true,
            unlock: 'pass.secured',
        },
        sentinel: {
            title: 'Wall guard',
            site: 'rampart',
            hp: 48,
            damage: 12,
            accuracy: 0.8,
            armor: 4,
            lethal: true,
            unlock: 'rampart.secured',
        },
    },
    activities: {
        ...capacities,
        ...recruitment,
        ...buildings,
        ...explorationActivities,
        ...workActivities,
        ...trainingActivities,
        ...gear,
    },
};
