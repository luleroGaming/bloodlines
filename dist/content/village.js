import { factor } from '../src/village/game.js';
export const monthMs = 1000;
export const attackMs = 500;
const arithmetic = (base, growth) => (level) => base + growth * (level - 1);
const level = (id, n = 1) => ({ prerequisite: id, test: c => c.level(id) >= n, hint: 'Terminez le chantier requis (niveau ' + n + ').' });
const known = (id, hint = 'Une connaissance vous manque.') => ({ prerequisite: id, test: c => c.has(id), hint });
const pop = (n) => ({ test: c => c.population >= n, hint: 'Population requise : ' + n + '.' });
const zone = (n) => ({ test: c => c.tier >= n, hint: 'Développez le territoire.' });
const stat = (id, n) => ({ test: c => c.attr(id) >= n, hint: id + ' ' + n + ' requis.' });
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
    return { ...profile, speed: profile.speed * (.22 + .78 * Math.min(1, skill / 10) ** 2), xp: { STR: .25, DEX: .25 } };
};
const town = (title, effort, extra = {}) => ({ title, group: 'town', progress: 'city', effort: typeof effort === 'number' ? () => effort : effort, modes: { P: c => c.tier === 0 ? villageBuild(c) : P(c) }, ...extra });
const train = (title, id, rate, use, gate) => ({ title, group: 'training', gate, modes: { P: c => ({ use, xp: { [id]: rate(c) } }) } });
const flow = (title, output, profile, gate) => ({ title, group: 'work', output, gate, reveal: gate ? c => gate.every(req => req.test(c)) : undefined, modes: { P: profile } });
const sight = (title, effort, distance, tier, gate) => ({
    title, group: 'territory', progress: 'site', effort: () => effort, tier, visibleFrom: tier, gate,
    modes: { E: c => ({ speed: 4 * F(c, 'END', 'INT') * distance * (c.has('trail') ? 1.2 : 1), use: { stamina: 28 }, xp: { END: 2, INT: 2 } }) },
});
const kit = (title, n, bill, equipment, gate) => ({ title, group: 'craft', progress: 'item', effort: () => n, gate, equipment, reveal: c => gate.every(req => req.test(c)),
    modes: { K: c => ({ speed: 4 * F(c, 'DEX', 'INT') * workshop(c) * c.tool('craft'), use: { stamina: 30 },
            perStep: Object.fromEntries(Object.entries(bill).map(([id, amount]) => [id, amount / n])), xp: { DEX: 3, INT: 1 } }) } });
const items = {
    axe: kit('Hache de pierre', 40, { wood: 60, stone: 30 }, { slot: 'tool', effect: 'wood', amount: 1.25 }, [known('bench')]),
    basket: kit('Panier renforcé', 35, { wood: 50 }, { slot: 'tool', effect: 'stone', amount: 1.25 }, [known('bench')]),
    hammer: kit('Marteau de bâtisseur', 55, { wood: 80, stone: 40 }, { slot: 'tool', effect: 'build', amount: 1.2 }, [known('workshop')]),
    club: kit('Bâton renforcé', 45, { wood: 80 }, { slot: 'weapon', effect: 'damage', amount: 3 }, [known('workshop')]),
    shield: kit('Bouclier de bois', 50, { wood: 100 }, { slot: 'armor', effect: 'armor', amount: 2 }, [known('workshop')]),
    precision: kit('Outils de précision', 80, { wood: 100, stone: 60 }, { slot: 'tool', effect: ['build', 'craft'], amount: 1.3 }, [known('carpentry'), level('workshop', 2)]),
    metalhammer: kit('Marteau métallique', 100, { wood: 100, metal: 80 }, { slot: 'tool', effect: 'build', amount: 1.5 }, [known('forge')]),
    metalweapon: kit('Arme métallique', 100, { wood: 50, metal: 100 }, { slot: 'weapon', effect: 'damage', amount: 7 }, [known('forge')]),
    metalarmor: kit('Protection résistante', 120, { metal: 120 }, { slot: 'armor', effect: 'armor', amount: 5 }, [known('forge')]),
};
const itemPrices = { wood: .6, stone: 1, metal: 4 };
const itemPurchases = Object.fromEntries(Object.entries(items).map(([id, item]) => {
    const gate = [known('market'), ...(item.gate ?? [])];
    return ['buy.' + id, {
            title: 'Acheter · ' + item.title, group: 'craft', progress: 'item', grantsItem: id, effort: () => 1,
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
const capacities = Object.fromEntries(zones.flatMap(([id, tier, max, amount, base, growth]) => [['farm', 'food', 'Vivres'], ['housing', 'housing', 'Logements']].map(([prefix, kind, title]) => [
    prefix + '.' + id, town(title + ' — ' + id, arithmetic(base, growth), { tier, visibleFrom: tier, max: () => max, capacity: { kind: kind, amount } }),
])));
const ceiling = (id, n) => [level('farm.' + id, n), level('housing.' + id, n)];
const max = (...values) => (tier) => values[tier] ?? 0;
const resident = (title, gate) => ({ title, gate });
const workers = {
    helper: { title: 'Aide de chantier', quality: .15, fee: 1100, charisma: 1, months: 30, gate: [] },
    laborer: { title: 'Manœuvre', quality: .25, fee: 2100, charisma: 6, months: 20, gate: [] },
    carpenter: { title: 'Charpentier', quality: 1.35, fee: 10000, charisma: 10, months: 44, gate: [known('carpenter', 'Attendez l’arrivée du menuisier.')] },
    mason: { title: 'Maçon', quality: 1.8, fee: 16000, charisma: 14, months: 55, gate: [known('quarry.secured', 'Sécurisez la carrière.')] },
    foreman: { title: 'Chef de chantier', quality: 2.5, fee: 24000, charisma: 18, months: 65, gate: [known('communal', 'Construisez la maison communale.')] },
};
const recruitment = Object.fromEntries(Object.entries(workers).map(([id, worker]) => [
    'recruit.' + id, {
        title: worker.title, group: 'recruitment', progress: 'recruitment', worker: id, effort: () => 1,
        gate: worker.gate,
        modes: {
            F: () => ({ speed: 1, perStep: { gold: worker.fee } }),
            P: c => ({ speed: F(c, 'CHA') / worker.months, use: { stamina: 8 }, xp: { CHA: 2 } }),
        },
        modeGate: { P: [{ test: c => c.attr('CHA') >= worker.charisma, hint: 'Charisme ' + worker.charisma + ' requis pour convaincre.' }] },
    },
]));
export const village = {
    workers,
    guildPopulation: 30000,
    lifespan: c => 40 + 1.5 * c.level('home') + (c.has('spring') ? 1 : 0) + (c.has('water') ? 2 : 0) + 2 * c.level('sanitation'),
    migration: c => ({ arrival: .05 + (c.has('reception') ? .005 : 0) + (c.has('pass.secured') ? .005 : 0), departure: .05,
        death: .001 * (c.has('water') ? .8 : 1) * .9 ** c.level('sanitation') }),
    recoveryFactor: c => .8 ** c.level('clinic'),
    defaults: { gold: 'job.manual', stamina: 'rest.home', wood: 'gather.wood', stone: 'gather.stone', ore: 'gather.ore', metal: 'make.metal', herb: 'gather.herb' },
    resources: { wood: [{ quality: 1 }, { id: 'forest.deep', quality: .7 }], stone: [{ quality: 1 }, { id: 'quarry.secured', quality: 1 }],
        ore: [{ id: 'pass.secured', quality: 1 }, { id: 'rampart.secured', quality: 1.5 }], herb: [{ id: 'marsh.secured', quality: 1 }] },
    residents: {
        instructor: resident('Un instructeur', [pop(16), level('training', 2)]),
        carpenter: resident('Un menuisier', [pop(18), { test: c => c.has('bench') || c.has('workshop'), hint: 'Établi ou Atelier 1 requis.' }]),
        merchant: resident('Un marchand', [pop(60), level('workshop')]),
        herbalist: resident('Un herboriste', [pop(80), known('water')]),
        foreman: resident('Un maître d’œuvre', [pop(100), level('workshop', 2)]),
        scribe: resident('Un scribe', [pop(250), known('communal')]),
    },
    encounters: {
        spar: { title: 'Joute', hp: 12, damage: 2, accuracy: .5, armor: 0, lethal: false },
        boar: { title: 'Sanglier', site: 'forest.deep', hp: 20, damage: 4, accuracy: .65, armor: 0, lethal: true, hunt: true },
        guard: { title: 'Gardien du coteau', site: 'quarry', hp: 24, damage: 8, accuracy: .75, armor: 0, lethal: true, unlock: 'quarry.secured' },
        beast: { title: 'Bête des marais', site: 'marsh', hp: 48, damage: 3, accuracy: .7, armor: 0, lethal: true, unlock: 'marsh.secured' },
        bandit: { title: 'Bandit du défilé', site: 'pass', hp: 30, damage: 9, accuracy: .9, armor: 3, lethal: true, unlock: 'pass.secured' },
        sentinel: { title: 'Sentinelle du rempart', site: 'rampart', hp: 48, damage: 12, accuracy: .8, armor: 4, lethal: true, unlock: 'rampart.secured' },
    },
    activities: {
        ...capacities,
        ...recruitment,
        home: town('Maison personnelle', arithmetic(190, 85), { benefit: 'Par niveau : repos à domicile +20 % du rendement de base, durée de vie estimée +1,5 an.', max: max(3, 6, 9, 12, 15) }),
        training: town('Terrain d’entraînement', arithmetic(215, 85), { benefit: 'Par niveau : entraînement physique +25 % de l’expérience de base.', max: max(2, 6, 9, 12, 15) }),
        workshop: town('Atelier', arithmetic(200, 60), { benefit: 'Par niveau : chantiers et fabrication +25 % de la vitesse de base.', max: max(1, 3, 6, 9, 12) }),
        forge: town('Forge', arithmetic(150, 70), { tier: 2, max: max(0, 0, 3, 6, 9), reveal: c => c.quality('ore') > 0, gate: [level('workshop', 2), { test: c => c.quality('ore') > 0, hint: 'Minerai requis.' }] }),
        archive: town('Maison des archives', arithmetic(120, 55), { modes: { A }, reveal: c => c.has('scribe'), gate: [known('scribe')], max: max(0, 0, 4, 6, 9) }),
        clinic: town('Dispensaire', arithmetic(100, 60), { reveal: c => c.has('herbalist'), gate: [known('herbalist'), { test: c => c.quality('herb') > 0 || (c.level('clinic') === 0 && c.has('market')), hint: 'Plantes des marais ou marché pour le premier niveau.' }],
            max: max(0, 2, 3, 5, 6), modes: { P: c => ({ ...P(c), perStep: { ...basic, herb: .2 } }) } }),
        college: town('Collège technique', arithmetic(260, 90), { tier: 3, modes: { A }, reveal: c => c.has('archive'), gate: [level('archive'), level('workshop', 4)], max: max(0, 0, 0, 4, 6) }),
        office: town('Bureau des travaux', arithmetic(220, 80), { tier: 3, modes: { A }, reveal: c => c.has('communal'), gate: [known('communal'), pop(3000)], max: max(0, 0, 0, 4, 6) }),
        sanitation: town('Aménagements sanitaires', arithmetic(180, 60), { tier: 3, reveal: c => c.has('water'), gate: [known('water')], max: max(0, 0, 0, 4, 6) }),
        woodshed: town('Bûcher', 70, { benefit: 'Accélère la collecte de bois de 15 %.', gate: [level('home', 2)] }),
        bench: town('Établi', 205, { benefit: 'Permet de fabriquer une hache et un panier.' }),
        spring: town('Canaliser la source', 205, { benefit: 'Augmente la durée de vie estimée d’un an.', reveal: c => c.has('spring.site'), gate: [known('spring.site')] }),
        orchard: town('Restaurer le verger', 210, { benefit: 'Augmente de 30 % les revenus du travail agricole.', reveal: c => c.has('orchard.site'), gate: [known('orchard.site')] }),
        trail: town('Chemin des bornes', 205, { benefit: 'Accélère les reconnaissances de 20 % et la collecte de bois de 10 %.', reveal: c => c.has('clearing'), gate: [known('clearing')] }),
        plateau: town('Défricher le plateau', 170, { gate: ceiling('village', 12), opensTier: 1 }),
        carpentry: town('Atelier de menuiserie', 140, { reveal: c => c.has('carpenter'), gate: [known('carpenter')] }),
        market: town('Marché', 160, { modes: { A }, reveal: c => c.has('merchant'), gate: [known('merchant')] }),
        inn: town('Auberge', 140, { benefit: 'Permet de récupérer plus vite en payant le repos.', reveal: c => c.has('merchant'), gate: [known('merchant')] }),
        water: town('Point d’eau amélioré', 120, { tier: 1 }),
        communal: town('Maison communale', 230, { modes: { A }, reveal: c => c.has('foreman'), gate: [known('foreman')] }),
        valley: town('Aménager la vallée', 400, { tier: 1, visibleFrom: 1, gate: [...ceiling('plateau', 12), level('workshop', 2), known('quarry.secured', 'Sécurisez la carrière.')], opensTier: 2 }),
        study: town('Salle d’étude', 180, { modes: { A }, reveal: c => c.has('relay'), gate: [known('relay'), level('archive')] }),
        network: town('Réseau d’ateliers', 550, { tier: 2, visibleFrom: 2, gate: [...ceiling('valley', 12), level('workshop', 4)] }),
        quarters: town('Organiser les quartiers', 420, { tier: 2, visibleFrom: 2, gate: [known('network')], opensTier: 3 }),
        halls: town('Halles de commerce', 300, { tier: 3, modes: { A }, reveal: c => c.has('market'), gate: [known('market'), pop(2000)] }),
        reception: town('Réseau d’accueil régional', 400, { tier: 2, gate: [known('oldroad')] }),
        metrozone: town('Ouvrir les extensions métropolitaines', 600, { tier: 3, gate: [...ceiling('quarters', 12), known('reception'), known('communal')], opensTier: 4 }),
        guild: town('Fonder la guilde', 800, { benefit: 'Objectif de la ville : fonder la guilde.', tier: 4, guild: true, gate: [known('communal'), known('network'), known('reception'), level('training', 4)] }),
        'spring.site': sight('Reconnaître la source', 40, 1, 0),
        'forest.deep': { ...sight('Reconnaître la Lisière profonde', 80, .8, 0), benefit: 'Améliore la collecte de bois et donne accès au sanglier.' },
        'orchard.site': sight('Reconnaître le vieux verger', 70, .9, 0),
        clearing: sight('Reconnaître la clairière des bornes', 80, .8, 0),
        quarry: { ...sight('Prospecter le coteau', 100, .7, 0, [level('farm.village')]), reveal: c => c.level('farm.village') >= 1 },
        marsh: sight('Reconnaître le marais des joncs', 110, .7, 1),
        relay: sight('Reconnaître les vestiges du relais', 100, .75, 1),
        pass: sight('Reconnaître le défilé', 160, .6, 2),
        oldroad: sight('Reconnaître l’ancienne route', 150, .6, 2),
        rampart: sight('Reconnaître les vestiges du rempart', 220, .55, 3),
        'rest.home': flow('Dormir chez soi', 'stamina', c => ({ make: { stamina: 120 * home(c) } })),
        'rest.inn': flow('Se reposer à l’auberge', 'stamina', () => ({ make: { stamina: 240 }, use: { gold: 24 } }), [known('inn')]),
        'job.manual': flow('Travail manuel', 'gold', c => ({ make: { gold: 60 * F(c, 'STR') * (1 + .15 * c.level('workshop')) }, use: { stamina: 30 }, xp: { STR: 3, END: 1 } })),
        'job.farm': flow('Travaux agricoles', 'gold', c => ({ make: { gold: 65 * F(c, 'END') * (1 + .025 * c.fields + (c.has('orchard') ? .3 : 0)) }, use: { stamina: 25 }, xp: { END: 3, STR: 1 } })),
        'job.craft': flow('Artisanat', 'gold', c => ({ make: { gold: 80 * F(c, 'DEX') * (1 + .15 * c.level('workshop')) }, use: { stamina: 25 }, xp: { DEX: 3, INT: 1 } }), [level('workshop')]),
        'job.carpentry': flow('Menuiserie', 'gold', c => ({ make: { gold: 100 * F(c, 'DEX') * (1 + .2 * c.level('workshop')) }, use: { stamina: 28 }, xp: { DEX: 4 } }), [known('carpentry')]),
        'job.trade': flow('Négoce local', 'gold', c => ({ make: { gold: 120 * F(c, 'INT', 'CHA') * (c.has('pass.secured') ? 1.15 : 1) }, use: { stamina: 20 }, xp: { CHA: 3, INT: 2 } }), [known('market')]),
        'job.accounts': flow('Tenir les comptes', 'gold', c => ({ make: { gold: 140 * F(c, 'INT') * (1 + .15 * c.level('archive')) }, use: { stamina: 12 }, xp: { INT: 4 } }), [level('archive', 2)]),
        'job.wholesale': flow('Commerce de gros', 'gold', c => ({ make: { gold: 240 * F(c, 'INT', 'CHA') * (c.has('pass.secured') ? 1.15 : 1) }, use: { stamina: 24 }, xp: { CHA: 4, INT: 2 } }), [known('halls')]),
        'job.organize': flow('Organisation de chantiers', 'gold', c => ({ make: { gold: 180 * F(c, 'INT', 'CHA') * (1 + .1 * c.level('office')) }, use: { stamina: 20 }, xp: { CHA: 4, INT: 2 } }), [known('office')]),
        'job.hunt': flow('Chasser les sangliers', 'gold', c => ({ speed: c.hunt.speed, makePerStep: { gold: 20 },
            perStep: { stamina: 4 * c.hunt.recovery }, use: { stamina: c.hunt.effort * F(c, 'END') }, xp: { STR: 2, DEX: 2, END: 1 } }), [{ test: c => !!c.hunt, hint: 'Qualification personnelle et rétablissement requis.' }]),
        'gather.wood': flow('Collecter du bois', 'wood', c => ({ make: { wood: 60 * timber(c) * F(c, 'STR', 'END') * c.tool('wood') }, use: { stamina: 24 }, xp: { STR: 2, END: 2 } })),
        'gather.stone': flow('Collecter des pierres', 'stone', c => ({ make: { stone: 40 * c.quality('stone') * F(c, 'STR', 'END') * c.tool('stone') }, use: { stamina: 30 }, xp: { STR: 2, END: 1 } })),
        'gather.ore': flow('Collecter du minerai', 'ore', c => ({ make: { ore: 30 * c.quality('ore') * F(c, 'STR', 'END') }, use: { stamina: 35 }, xp: { STR: 2, END: 2 } }), [{ test: c => c.quality('ore') > 0, hint: 'Gisement requis.' }]),
        'gather.herb': flow('Cueillir des plantes', 'herb', c => ({ make: { herb: 20 * c.quality('herb') * F(c, 'DEX', 'INT') }, use: { stamina: 16 }, xp: { DEX: 2, INT: 1 } }), [known('marsh.secured')]),
        'buy.wood': flow('Acheter du bois', 'wood', () => ({ make: { wood: 120 }, use: { gold: 72 }, xp: { CHA: 1 } }), [known('market')]),
        'buy.stone': flow('Acheter de la pierre', 'stone', () => ({ make: { stone: 90 }, use: { gold: 90 }, xp: { CHA: 1 } }), [known('market'), known('quarry.secured')]),
        'buy.ore': flow('Acheter du minerai', 'ore', () => ({ make: { ore: 60 }, use: { gold: 120 }, xp: { CHA: 1 } }), [known('market'), known('forge')]),
        'buy.herb': flow('Acheter des plantes', 'herb', () => ({ make: { herb: 40 }, use: { gold: 60 }, xp: { CHA: 1 } }), [known('market')]),
        'make.metal': flow('Forger du métal', 'metal', c => ({ make: { metal: 30 * F(c, 'DEX') * (1 + .2 * c.level('forge')) }, use: { ore: 60, wood: 20, stamina: 36 }, xp: { DEX: 3, INT: 1 } }), [known('forge'), stat('DEX', 3)]),
        'train.run': train('Courir', 'END', c => 8 * training(c), { stamina: 24 }),
        'train.str': train('Exercices de force', 'STR', c => 8 * training(c), { stamina: 24 }),
        'train.dex': train('Exercices d’adresse', 'DEX', c => 8 * training(c), { stamina: 24 }),
        'train.read': train('Lire seul', 'INT', c => 8 * reading(c), { stamina: 12 }),
        'train.super.str': train('Force supervisée', 'STR', c => 15 * training(c), { gold: 60, stamina: 30 }, [known('instructor')]),
        'train.super.dex': train('Adresse supervisée', 'DEX', c => 15 * training(c), { gold: 60, stamina: 30 }, [known('instructor')]),
        'train.advanced.str': train('Force avancée', 'STR', c => 22 * training(c), { gold: 100, stamina: 36 }, [known('instructor'), level('training', 4)]),
        'train.advanced.dex': train('Adresse avancée', 'DEX', c => 22 * training(c), { gold: 100, stamina: 36 }, [known('instructor'), level('training', 4)]),
        'train.advanced.end': train('Endurance avancée', 'END', c => 22 * training(c), { gold: 100, stamina: 36 }, [known('instructor'), level('training', 4)]),
        'train.admin': train('Pratique administrative', 'CHA', c => 8 * reading(c), { stamina: 16 }, [known('communal')]),
        'train.study': train('Étudier au relais', 'INT', c => 16 * reading(c), { stamina: 12 }, [known('study')]),
        'train.college.dex': train('Adresse au collège', 'DEX', c => 26 * reading(c), { gold: 120, stamina: 40 }, [known('college')]),
        'train.college.int': train('Études au collège', 'INT', c => 26 * reading(c), { gold: 120, stamina: 40 }, [known('college')]),
        ...items, ...itemPurchases,
    },
};
