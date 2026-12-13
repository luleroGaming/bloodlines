import { attributeFactor, known, level, pop, workshop } from './shared.js';
const arithmetic = (base, growth) => (level) => base + growth * (level - 1);
const network = (c) => (c.has('network') ? 3 : 1);
const construction = (c) => workshop(c) * network(c);
const basic = { wood: 5, stone: 2, gold: 2 };
const physical = (c) => ({
    speed: 4 * attributeFactor(c, 'STR', 'DEX') * construction(c) * c.tool('build'),
    perStep: basic,
    use: { stamina: 48 },
    xp: { STR: 2, DEX: 2 },
});
const admin = (c) => ({
    speed: 4 * attributeFactor(c, 'INT', 'CHA') * construction(c),
    perStep: { wood: 3, stone: 1, gold: 2 },
    use: { stamina: 24 },
    xp: { INT: 2, CHA: 2 },
});
const villageBuild = (c) => {
    const profile = physical(c);
    const skill = (c.attr('STR') + c.attr('DEX')) / 2 - 1;
    return {
        ...profile,
        speed: profile.speed * (0.09 + 0.91 * Math.min(1, skill / 10) ** 2),
        xp: { STR: 0.25, DEX: 0.25 },
    };
};
const town = (title, effort, extra = {}) => ({
    title,
    group: 'town',
    progress: 'city',
    effort: typeof effort === 'number' ? () => effort : effort,
    modes: { P: (c) => (c.tier === 0 ? villageBuild(c) : physical(c)) },
    ...extra,
});
const zones = [
    ['village', 0, 12, 1, 225, 31],
    ['plateau', 1, 12, 10, 110, 30],
    ['valley', 2, 12, 100, 294, 73],
    ['quarters', 3, 12, 1000, 150, 55],
    ['metro', 4, 8, 2500, 600, 150],
];
const areaNames = ['Village', 'Plateau', 'Valley', 'District', 'City'];
export const capacities = Object.fromEntries(zones.flatMap(([id, tier, max, amount, base, growth]) => [
    ['farm', 'food', 'Farm'],
    ['housing', 'housing', 'Housing'],
].map(([prefix, kind, title]) => [
    prefix + '.' + id,
    town(areaNames[tier] + ' ' + title, arithmetic(base, growth), {
        tier,
        visibleFrom: tier,
        max: () => max,
        capacity: { kind: kind, amount },
    }),
])));
const ceiling = (id, n) => [level('farm.' + id, n), level('housing.' + id, n)];
const max = (...values) => (tier) => values[tier] ?? 0;
export const buildings = {
    home: town('Home', arithmetic(190, 85), { benefit: 'Rest +20% · life +1.5 yr', max: max(3, 6, 9, 12, 15) }),
    training: town('Training ground', arithmetic(215, 85), {
        benefit: 'Physical training XP +25%',
        max: max(2, 6, 9, 12, 15),
    }),
    workshop: town('Workshop', arithmetic(200, 60), {
        benefit: 'Build and craft +25%',
        max: max(1, 3, 6, 9, 12),
    }),
    forge: town('Forge', arithmetic(150, 70), {
        benefit: 'Smelt +20% · metal gear',
        tier: 2,
        max: max(0, 0, 3, 6, 9),
        reveal: (c) => c.quality('ore') > 0,
        gate: [level('workshop', 2), { test: (c) => c.quality('ore') > 0, hint: 'ore' }],
    }),
    archive: town('Archives', arithmetic(120, 55), {
        benefit: 'Study XP +25% · better pay',
        modes: { A: admin },
        reveal: (c) => c.has('scribe'),
        gate: [known('scribe')],
        max: max(0, 0, 4, 6, 9),
    }),
    clinic: town('Clinic', arithmetic(100, 60), {
        benefit: 'Injury recovery −20%',
        reveal: (c) => c.has('herbalist'),
        gate: [
            known('herbalist'),
            {
                test: (c) => c.quality('herb') > 0 || (c.level('clinic') === 0 && c.has('market')),
                hint: 'herbs (market for Lv 1)',
            },
        ],
        max: max(0, 2, 3, 5, 6),
        modes: { P: (c) => ({ ...physical(c), perStep: { ...basic, herb: 0.2 } }) },
    }),
    college: town('College', arithmetic(260, 90), {
        benefit: 'Study XP +15% · new lessons',
        tier: 3,
        modes: { A: admin },
        reveal: (c) => c.has('archive'),
        gate: [level('archive'), level('workshop', 4)],
        max: max(0, 0, 0, 4, 6),
    }),
    office: town('Works office', arithmetic(220, 80), {
        benefit: 'Manage builds for gold',
        tier: 3,
        modes: { A: admin },
        reveal: (c) => c.has('communal'),
        gate: [known('communal'), pop(3000)],
        max: max(0, 0, 0, 4, 6),
    }),
    sanitation: town('Sanitation', arithmetic(180, 60), {
        benefit: 'Life +2 yr · fewer deaths',
        tier: 3,
        reveal: (c) => c.has('water'),
        gate: [known('water')],
        max: max(0, 0, 0, 4, 6),
    }),
    woodshed: town('Woodshed', 70, { benefit: 'Wood +15%.', gate: [level('home', 2)] }),
    bench: town('Workbench', 205, { benefit: 'Craft axe and basket.' }),
    spring: town('Tap spring', 205, {
        benefit: 'Life +1 yr.',
        reveal: (c) => c.has('spring.site'),
        gate: [known('spring.site')],
    }),
    orchard: town('Restore orchard', 210, {
        benefit: 'Base farm pay +30%.',
        reveal: (c) => c.has('orchard.site'),
        gate: [known('orchard.site')],
    }),
    trail: town('Marker trail', 205, {
        benefit: 'Explore +20%, wood +10%.',
        reveal: (c) => c.has('clearing'),
        gate: [known('clearing')],
    }),
    plateau: town('Clear plateau', 170, { gate: ceiling('village', 12), opensTier: 1 }),
    carpentry: town('Woodshop', 140, {
        benefit: 'Unlock carpentry and fine tools',
        reveal: (c) => c.has('carpenter'),
        gate: [known('carpenter')],
    }),
    market: town('Market', 160, {
        benefit: 'Trade, buy gear and supplies',
        modes: { A: admin },
        reveal: (c) => c.has('merchant'),
        gate: [known('merchant')],
    }),
    inn: town('Inn', 140, {
        benefit: 'Pay for faster rest.',
        reveal: (c) => c.has('merchant'),
        gate: [known('merchant')],
    }),
    water: town('Better well', 120, { benefit: 'Life +2 yr · fewer deaths', tier: 1 }),
    communal: town('Town hall', 230, {
        benefit: 'Admin drills · hire foreman',
        modes: { A: admin },
        reveal: (c) => c.has('foreman'),
        gate: [known('foreman')],
    }),
    valley: town('Settle valley', 400, {
        tier: 1,
        visibleFrom: 1,
        gate: [...ceiling('plateau', 12), level('workshop', 2), known('quarry.secured')],
        opensTier: 2,
    }),
    study: town('Study hall', 180, {
        benefit: 'Unlock faster INT training',
        modes: { A: admin },
        reveal: (c) => c.has('relay'),
        gate: [known('relay'), level('archive')],
    }),
    network: town('Workshop network', 550, {
        benefit: 'Build ×3 · unlock districts',
        tier: 2,
        visibleFrom: 2,
        gate: [...ceiling('valley', 12), level('workshop', 4)],
    }),
    quarters: town('Build districts', 420, { tier: 2, visibleFrom: 2, gate: [known('network')], opensTier: 3 }),
    halls: town('Trade halls', 300, {
        benefit: 'Unlock wholesale trade',
        tier: 3,
        modes: { A: admin },
        reveal: (c) => c.has('market'),
        gate: [known('market'), pop(2000)],
    }),
    reception: town('Welcome network', 400, {
        benefit: 'More settlers · needed for city',
        tier: 2,
        gate: [known('oldroad')],
    }),
    metrozone: town('Expand city', 600, {
        tier: 3,
        gate: [...ceiling('quarters', 12), known('reception'), known('communal')],
        opensTier: 4,
    }),
    guild: town('Found guild', 800, {
        benefit: 'Win game.',
        tier: 4,
        guild: true,
        gate: [known('communal'), known('network'), known('reception'), level('training', 4)],
    }),
};
