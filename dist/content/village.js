import { factor } from './progression.js';
export const monthMs = 1000;
export const attackMs = 500;
const arithmetic = (base, growth) => (level) => base + growth * (level - 1);
const level = (id, n = 1) => ({ prerequisite: id, level: n, test: c => c.level(id) >= n });
const known = (id) => ({ prerequisite: id, test: c => c.has(id) });
const pop = (n) => ({ test: c => c.population >= n, hint: n + ' people' });
const stat = (id, n) => ({ test: c => c.attr(id) >= n, hint: id + ' ' + n });
const F = (c, ...ids) => ids.reduce((sum, id) => sum + factor(c.attr(id)), 0) / ids.length;
const home = (c) => 1 + .2 * c.level('home');
const training = (c) => 1 + .25 * c.level('training');
const reading = (c) => 1 + .25 * c.level('archive') + .15 * c.level('college');
const workshop = (c) => 1 + .25 * c.level('workshop');
const network = (c) => c.has('network') ? 3 : 1;
const timber = (c) => c.quality('wood') * (c.has('woodshed') ? 1.15 : 1) * (c.has('trail') ? 1.10 : 1);
const construction = (c) => workshop(c) * network(c);
const basic = { wood: 5, stone: 2, gold: 2 };
const P = (c) => ({ speed: 4 * F(c, 'STR', 'DEX') * construction(c) * c.tool('build'), perStep: basic, use: { stamina: 48 }, xp: { STR: 2, DEX: 2 } });
const A = (c) => ({ speed: 4 * F(c, 'INT', 'CHA') * construction(c), perStep: { wood: 3, stone: 1, gold: 2 }, use: { stamina: 24 }, xp: { INT: 2, CHA: 2 } });
const villageBuild = (c) => {
    const profile = P(c);
    const skill = (c.attr('STR') + c.attr('DEX')) / 2 - 1;
    return { ...profile, speed: profile.speed * (.09 + .91 * Math.min(1, skill / 10) ** 2), xp: { STR: .25, DEX: .25 } };
};
const town = (title, effort, extra = {}) => ({ title, group: 'town', progress: 'city', effort: typeof effort === 'number' ? () => effort : effort, modes: { P: c => c.tier === 0 ? villageBuild(c) : P(c) }, ...extra });
const trainingHints = {
    STR: 'Build faster and hit harder', DEX: 'Build, craft and hit more often', END: 'More HP · less rest',
    INT: 'Explore and craft faster', CHA: 'Persuade and trade better',
};
const train = (title, id, rate, use, gate) => ({ title, group: 'training', benefit: trainingHints[id], gate, modes: { P: c => ({ use, xp: { [id]: rate(c) } }) } });
const flow = (title, output, profile, gate) => ({ title, group: 'work', output, gate, reveal: gate ? c => gate.every(req => req.test(c)) : undefined, modes: { P: profile } });
const sight = (title, effort, distance, tier, benefit, gate) => ({
    title, benefit, group: 'territory', progress: 'site', effort: () => effort, tier, visibleFrom: tier, gate,
    modes: { E: c => ({ speed: 4 * F(c, 'END', 'INT') * distance * (c.has('trail') ? 1.2 : 1), use: { stamina: 28 }, xp: { END: 2, INT: 2 } }) },
});
const kit = (title, n, bill, equipment, gate) => ({ title, group: 'craft', progress: 'item', effort: () => n, gate, equipment, reveal: c => gate.every(req => req.test(c)),
    modes: { K: c => ({ speed: 4 * F(c, 'DEX', 'INT') * workshop(c) * c.tool('craft'), use: { stamina: 30 },
            perStep: Object.fromEntries(Object.entries(bill).map(([id, amount]) => [id, amount / n])), xp: { DEX: 3, INT: 1 } }) } });
const items = {
    axe: kit('Stone axe', 40, { wood: 60, stone: 30 }, { slot: 'tool', effect: 'wood', amount: 1.25 }, [known('bench')]),
    basket: kit('Strong basket', 35, { wood: 50 }, { slot: 'tool', effect: 'stone', amount: 1.25 }, [known('bench')]),
    hammer: kit('Builder’s hammer', 55, { wood: 80, stone: 40 }, { slot: 'tool', effect: 'build', amount: 1.2 }, [known('workshop')]),
    club: kit('Sturdy club', 45, { wood: 80 }, { slot: 'weapon', effect: 'damage', amount: 3 }, [known('workshop')]),
    shield: kit('Wood shield', 50, { wood: 100 }, { slot: 'armor', effect: 'armor', amount: 2 }, [known('workshop')]),
    precision: kit('Fine tools', 80, { wood: 100, stone: 60 }, { slot: 'tool', effect: ['build', 'craft'], amount: 1.3 }, [known('carpentry'), level('workshop', 2)]),
    metalhammer: kit('Metal hammer', 100, { wood: 100, metal: 80 }, { slot: 'tool', effect: 'build', amount: 1.5 }, [known('forge')]),
    metalweapon: kit('Metal weapon', 100, { wood: 50, metal: 100 }, { slot: 'weapon', effect: 'damage', amount: 7 }, [known('forge')]),
    metalarmor: kit('Heavy armor', 120, { metal: 120 }, { slot: 'armor', effect: 'armor', amount: 5 }, [known('forge')]),
};
const itemPrices = { wood: .6, stone: 1, metal: 4 };
const itemPurchases = Object.fromEntries(Object.entries(items).map(([id, item]) => {
    const gate = [known('market'), ...(item.gate ?? [])];
    return ['buy.' + id, {
            title: 'Buy · ' + item.title, group: 'craft', progress: 'item', grantsItem: id, effort: () => 1,
            gate, reveal: (c) => gate.every(rule => rule.test(c)),
            modes: { F: (c) => {
                    const bill = item.modes.K(c).perStep;
                    const gold = materialsPrice(bill) * item.effort(1) * 1.5;
                    return { speed: 4, perStep: { gold }, use: { stamina: 12 }, xp: { CHA: 1 } };
                } },
        }];
}));
function materialsPrice(bill) {
    return Object.entries(bill).reduce((total, [id, amount]) => total + amount * (itemPrices[id] ?? 0), 0);
}
const zones = [
    ['village', 0, 12, 1, 225, 31], ['plateau', 1, 12, 10, 110, 30], ['valley', 2, 12, 100, 294, 73],
    ['quarters', 3, 12, 1000, 150, 55], ['metro', 4, 8, 2500, 600, 150],
];
const areaNames = ['Village', 'Plateau', 'Valley', 'District', 'City'];
const capacities = Object.fromEntries(zones.flatMap(([id, tier, max, amount, base, growth]) => [['farm', 'food', 'Farm'], ['housing', 'housing', 'Housing']].map(([prefix, kind, title]) => [
    prefix + '.' + id, town(areaNames[tier] + ' ' + title, arithmetic(base, growth), { tier, visibleFrom: tier, max: () => max, capacity: { kind: kind, amount } }),
])));
const ceiling = (id, n) => [level('farm.' + id, n), level('housing.' + id, n)];
const max = (...values) => (tier) => values[tier] ?? 0;
const resident = (title, gate) => ({ title, gate });
const workers = {
    helper: { title: 'Helper', quality: .15, fee: 1100, charisma: 1, months: 30, gate: [] },
    laborer: { title: 'Laborer', quality: .25, fee: 2100, charisma: 6, months: 20, gate: [] },
    carpenter: { title: 'Carpenter', quality: 1.35, fee: 10000, charisma: 10, months: 44, gate: [known('carpenter')] },
    mason: { title: 'Mason', quality: 1.8, fee: 16000, charisma: 14, months: 55, gate: [known('quarry.secured')] },
    foreman: { title: 'Foreman', quality: 2.5, fee: 24000, charisma: 18, months: 65, gate: [known('communal')] },
};
const recruitment = Object.fromEntries(Object.entries(workers).map(([id, worker]) => [
    'recruit.' + id, {
        title: worker.title, group: 'recruitment', progress: 'recruitment', worker: id, effort: () => 1,
        gate: worker.gate,
        modes: {
            F: () => ({ speed: 1, perStep: { gold: worker.fee } }),
            P: c => ({ speed: F(c, 'CHA') / worker.months, use: { stamina: 8 }, xp: { CHA: 2 } }),
        },
        modeGate: { P: [stat('CHA', worker.charisma)] },
    },
]));
export const village = {
    workers,
    guildPopulation: 30000,
    lifespan: { baseYears: 40, bonuses: {
            home: c => 1.5 * c.level('home'), spring: c => c.has('spring') ? 1 : 0,
            water: c => c.has('water') ? 2 : 0, sanitation: c => 2 * c.level('sanitation'),
        } },
    migration: c => ({ arrival: .05 + (c.has('reception') ? .005 : 0) + (c.has('pass.secured') ? .005 : 0), departure: .05,
        death: .001 * (c.has('water') ? .8 : 1) * .9 ** c.level('sanitation') }),
    recoveryFactor: c => .8 ** c.level('clinic'),
    defaults: { gold: 'job.manual', stamina: 'rest.home', wood: 'gather.wood', stone: 'gather.stone', ore: 'gather.ore', metal: 'make.metal', herb: 'gather.herb' },
    resources: { wood: [{ quality: 1 }, { id: 'forest.deep', quality: .7 }], stone: [{ quality: 1 }, { id: 'quarry.secured', quality: 1 }],
        ore: [{ id: 'pass.secured', quality: 1 }, { id: 'rampart.secured', quality: 1.5 }], herb: [{ id: 'marsh.secured', quality: 1 }] },
    residents: {
        instructor: resident('Trainer', [pop(16), level('training', 2)]),
        carpenter: resident('Woodworker', [pop(18), { test: c => c.has('bench') || c.has('workshop'), hint: 'Workbench or Workshop I' }]),
        merchant: resident('Trader', [pop(60), level('workshop')]),
        herbalist: resident('Herbalist', [pop(80), known('water')]),
        foreman: resident('Master builder', [pop(100), level('workshop', 2)]),
        scribe: resident('Scribe', [pop(250), known('communal')]),
    },
    encounters: {
        spar: { title: 'Spar', hp: 12, damage: 2, accuracy: .5, armor: 0, lethal: false },
        boar: { title: 'Boar', site: 'forest.deep', hp: 20, damage: 4, accuracy: .65, armor: 0, lethal: true, hunt: true },
        guard: { title: 'Hill guard', site: 'quarry', hp: 24, damage: 8, accuracy: .75, armor: 0, lethal: true, unlock: 'quarry.secured' },
        beast: { title: 'Marsh beast', site: 'marsh', hp: 48, damage: 3, accuracy: .7, armor: 0, lethal: true, unlock: 'marsh.secured' },
        bandit: { title: 'Pass bandit', site: 'pass', hp: 30, damage: 9, accuracy: .9, armor: 3, lethal: true, unlock: 'pass.secured' },
        sentinel: { title: 'Wall guard', site: 'rampart', hp: 48, damage: 12, accuracy: .8, armor: 4, lethal: true, unlock: 'rampart.secured' },
    },
    activities: {
        ...capacities,
        ...recruitment,
        home: town('Home', arithmetic(190, 85), { benefit: 'Rest +20% · life +1.5 yr', max: max(3, 6, 9, 12, 15) }),
        training: town('Training ground', arithmetic(215, 85), { benefit: 'Physical training XP +25%', max: max(2, 6, 9, 12, 15) }),
        workshop: town('Workshop', arithmetic(200, 60), { benefit: 'Build and craft +25%', max: max(1, 3, 6, 9, 12) }),
        forge: town('Forge', arithmetic(150, 70), { benefit: 'Smelt +20% · metal gear', tier: 2, max: max(0, 0, 3, 6, 9), reveal: c => c.quality('ore') > 0, gate: [level('workshop', 2), { test: c => c.quality('ore') > 0, hint: 'ore' }] }),
        archive: town('Archives', arithmetic(120, 55), { benefit: 'Study XP +25% · better pay', modes: { A }, reveal: c => c.has('scribe'), gate: [known('scribe')], max: max(0, 0, 4, 6, 9) }),
        clinic: town('Clinic', arithmetic(100, 60), { benefit: 'Injury recovery −20%', reveal: c => c.has('herbalist'), gate: [known('herbalist'), { test: c => c.quality('herb') > 0 || (c.level('clinic') === 0 && c.has('market')), hint: 'herbs (market for Lv 1)' }],
            max: max(0, 2, 3, 5, 6), modes: { P: c => ({ ...P(c), perStep: { ...basic, herb: .2 } }) } }),
        college: town('College', arithmetic(260, 90), { benefit: 'Study XP +15% · new lessons', tier: 3, modes: { A }, reveal: c => c.has('archive'), gate: [level('archive'), level('workshop', 4)], max: max(0, 0, 0, 4, 6) }),
        office: town('Works office', arithmetic(220, 80), { benefit: 'Manage builds for gold', tier: 3, modes: { A }, reveal: c => c.has('communal'), gate: [known('communal'), pop(3000)], max: max(0, 0, 0, 4, 6) }),
        sanitation: town('Sanitation', arithmetic(180, 60), { benefit: 'Life +2 yr · fewer deaths', tier: 3, reveal: c => c.has('water'), gate: [known('water')], max: max(0, 0, 0, 4, 6) }),
        woodshed: town('Woodshed', 70, { benefit: 'Wood +15%.', gate: [level('home', 2)] }),
        bench: town('Workbench', 205, { benefit: 'Craft axe and basket.' }),
        spring: town('Tap spring', 205, { benefit: 'Life +1 yr.', reveal: c => c.has('spring.site'), gate: [known('spring.site')] }),
        orchard: town('Restore orchard', 210, { benefit: 'Base farm pay +30%.', reveal: c => c.has('orchard.site'), gate: [known('orchard.site')] }),
        trail: town('Marker trail', 205, { benefit: 'Explore +20%, wood +10%.', reveal: c => c.has('clearing'), gate: [known('clearing')] }),
        plateau: town('Clear plateau', 170, { gate: ceiling('village', 12), opensTier: 1 }),
        carpentry: town('Woodshop', 140, { benefit: 'Unlock carpentry and fine tools', reveal: c => c.has('carpenter'), gate: [known('carpenter')] }),
        market: town('Market', 160, { benefit: 'Trade, buy gear and supplies', modes: { A }, reveal: c => c.has('merchant'), gate: [known('merchant')] }),
        inn: town('Inn', 140, { benefit: 'Pay for faster rest.', reveal: c => c.has('merchant'), gate: [known('merchant')] }),
        water: town('Better well', 120, { benefit: 'Life +2 yr · fewer deaths', tier: 1 }),
        communal: town('Town hall', 230, { benefit: 'Admin drills · hire foreman', modes: { A }, reveal: c => c.has('foreman'), gate: [known('foreman')] }),
        valley: town('Settle valley', 400, { tier: 1, visibleFrom: 1, gate: [...ceiling('plateau', 12), level('workshop', 2), known('quarry.secured')], opensTier: 2 }),
        study: town('Study hall', 180, { benefit: 'Unlock faster INT training', modes: { A }, reveal: c => c.has('relay'), gate: [known('relay'), level('archive')] }),
        network: town('Workshop network', 550, { benefit: 'Build ×3 · unlock districts', tier: 2, visibleFrom: 2, gate: [...ceiling('valley', 12), level('workshop', 4)] }),
        quarters: town('Build districts', 420, { tier: 2, visibleFrom: 2, gate: [known('network')], opensTier: 3 }),
        halls: town('Trade halls', 300, { benefit: 'Unlock wholesale trade', tier: 3, modes: { A }, reveal: c => c.has('market'), gate: [known('market'), pop(2000)] }),
        reception: town('Welcome network', 400, { benefit: 'More settlers · needed for city', tier: 2, gate: [known('oldroad')] }),
        metrozone: town('Expand city', 600, { tier: 3, gate: [...ceiling('quarters', 12), known('reception'), known('communal')], opensTier: 4 }),
        guild: town('Found guild', 800, { benefit: 'Win game.', tier: 4, guild: true, gate: [known('communal'), known('network'), known('reception'), level('training', 4)] }),
        'spring.site': sight('Spring', 40, 1, 0, 'Tap spring → life +1 yr.'),
        'forest.deep': sight('Deep woods', 1250, .8, 0, 'Wood +70% · unlock boar', [known('clearing')]),
        'orchard.site': sight('Old orchard', 70, .9, 0, 'Restore → base farm pay +30%'),
        clearing: sight('Clearing', 80, .8, 0, 'Unlock deep woods and trail'),
        quarry: { ...sight('Hillside', 100, .7, 0, 'Beat guard → stone ×2, mason', [level('farm.village')]), reveal: c => c.level('farm.village') >= 1 },
        marsh: sight('Marsh', 110, .7, 1, 'Beat beast → herbs for clinic.'),
        relay: sight('Outpost ruins', 100, .75, 1, 'Archives → study hall for INT'),
        pass: sight('Pass', 160, .6, 2, 'Win → ore, trade +15%, settlers'),
        oldroad: sight('Old road', 150, .6, 2, 'Welcome network → more settlers'),
        rampart: sight('Wall ruins', 220, .55, 3, 'Beat guard → more ore.'),
        'rest.home': flow('Sleep at home', 'stamina', c => ({ make: { stamina: 120 * home(c) } })),
        'rest.inn': flow('Rest at inn', 'stamina', () => ({ make: { stamina: 240 }, use: { gold: 24 } }), [known('inn')]),
        'job.manual': flow('Manual labor', 'gold', c => ({ make: { gold: 60 * F(c, 'STR') * (1 + .15 * c.level('workshop')) }, use: { stamina: 30 }, xp: { STR: 3, END: 1 } })),
        'job.farm': flow('Farm work', 'gold', c => ({ make: { gold: 65 * F(c, 'END') * (1 + .025 * c.fields + (c.has('orchard') ? .3 : 0)) }, use: { stamina: 25 }, xp: { END: 3, STR: 1 } })),
        'job.craft': flow('Craft goods', 'gold', c => ({ make: { gold: 80 * F(c, 'DEX') * (1 + .15 * c.level('workshop')) }, use: { stamina: 25 }, xp: { DEX: 3, INT: 1 } }), [level('workshop')]),
        'job.carpentry': flow('Carpentry', 'gold', c => ({ make: { gold: 100 * F(c, 'DEX') * (1 + .2 * c.level('workshop')) }, use: { stamina: 28 }, xp: { DEX: 4 } }), [known('carpentry')]),
        'job.trade': flow('Local trade', 'gold', c => ({ make: { gold: 120 * F(c, 'INT', 'CHA') * (c.has('pass.secured') ? 1.15 : 1) }, use: { stamina: 20 }, xp: { CHA: 3, INT: 2 } }), [known('market')]),
        'job.accounts': flow('Keep books', 'gold', c => ({ make: { gold: 140 * F(c, 'INT') * (1 + .15 * c.level('archive')) }, use: { stamina: 12 }, xp: { INT: 4 } }), [level('archive', 2)]),
        'job.wholesale': flow('Wholesale', 'gold', c => ({ make: { gold: 240 * F(c, 'INT', 'CHA') * (c.has('pass.secured') ? 1.15 : 1) }, use: { stamina: 24 }, xp: { CHA: 4, INT: 2 } }), [known('halls')]),
        'job.organize': flow('Manage builds', 'gold', c => ({ make: { gold: 180 * F(c, 'INT', 'CHA') * (1 + .1 * c.level('office')) }, use: { stamina: 20 }, xp: { CHA: 4, INT: 2 } }), [known('office')]),
        'job.hunt': flow('Hunt boar', 'gold', c => ({ speed: c.hunt.speed, makePerStep: { gold: 20 },
            perStep: { stamina: 4 * c.hunt.recovery }, use: { stamina: c.hunt.effort * F(c, 'END') }, xp: { STR: 2, DEX: 2, END: 1 } }), [{ test: c => !!c.hunt, hint: 'boar victory and recovery' }]),
        'gather.wood': flow('Chop wood', 'wood', c => ({ make: { wood: 60 * timber(c) * F(c, 'STR', 'END') * c.tool('wood') }, use: { stamina: 24 }, xp: { STR: 2, END: 2 } })),
        'gather.stone': flow('Gather stone', 'stone', c => ({ make: { stone: 40 * c.quality('stone') * F(c, 'STR', 'END') * c.tool('stone') }, use: { stamina: 30 }, xp: { STR: 2, END: 1 } })),
        'gather.ore': flow('Mine ore', 'ore', c => ({ make: { ore: 30 * c.quality('ore') * F(c, 'STR', 'END') }, use: { stamina: 35 }, xp: { STR: 2, END: 2 } }), [{ test: c => c.quality('ore') > 0, hint: 'ore deposit' }]),
        'gather.herb': flow('Gather herbs', 'herb', c => ({ make: { herb: 20 * c.quality('herb') * F(c, 'DEX', 'INT') }, use: { stamina: 16 }, xp: { DEX: 2, INT: 1 } }), [known('marsh.secured')]),
        'buy.wood': flow('Buy wood', 'wood', () => ({ make: { wood: 120 }, use: { gold: 72 }, xp: { CHA: 1 } }), [known('market')]),
        'buy.stone': flow('Buy stone', 'stone', () => ({ make: { stone: 90 }, use: { gold: 90 }, xp: { CHA: 1 } }), [known('market'), known('quarry.secured')]),
        'buy.ore': flow('Buy ore', 'ore', () => ({ make: { ore: 60 }, use: { gold: 120 }, xp: { CHA: 1 } }), [known('market'), known('forge')]),
        'buy.herb': flow('Buy herbs', 'herb', () => ({ make: { herb: 40 }, use: { gold: 60 }, xp: { CHA: 1 } }), [known('market')]),
        'make.metal': flow('Smelt metal', 'metal', c => ({ make: { metal: 30 * F(c, 'DEX') * (1 + .2 * c.level('forge')) }, use: { ore: 60, wood: 20, stamina: 36 }, xp: { DEX: 3, INT: 1 } }), [known('forge'), stat('DEX', 3)]),
        'train.run': train('Run', 'END', c => 8 * training(c), { stamina: 24 }),
        'train.str': train('Lift', 'STR', c => 8 * training(c), { stamina: 24 }),
        'train.dex': train('Dexterity drills', 'DEX', c => 8 * training(c), { stamina: 24 }),
        'train.read': train('Read', 'INT', c => 8 * reading(c), { stamina: 12 }),
        'train.super.str': train('Coached strength', 'STR', c => 15 * training(c), { gold: 60, stamina: 30 }, [known('instructor')]),
        'train.super.dex': train('Coached dexterity', 'DEX', c => 15 * training(c), { gold: 60, stamina: 30 }, [known('instructor')]),
        'train.advanced.str': train('Advanced strength', 'STR', c => 22 * training(c), { gold: 100, stamina: 36 }, [known('instructor'), level('training', 4)]),
        'train.advanced.dex': train('Advanced dexterity', 'DEX', c => 22 * training(c), { gold: 100, stamina: 36 }, [known('instructor'), level('training', 4)]),
        'train.advanced.end': train('Advanced endurance', 'END', c => 22 * training(c), { gold: 100, stamina: 36 }, [known('instructor'), level('training', 4)]),
        'train.admin': train('Admin drills', 'CHA', c => 8 * reading(c), { stamina: 16 }, [known('communal')]),
        'train.study': train('Study at outpost', 'INT', c => 16 * reading(c), { stamina: 12 }, [known('study')]),
        'train.college.dex': train('College dexterity', 'DEX', c => 26 * reading(c), { gold: 120, stamina: 40 }, [known('college')]),
        'train.college.int': train('College study', 'INT', c => 26 * reading(c), { gold: 120, stamina: 40 }, [known('college')]),
        ...items, ...itemPurchases,
    },
};
