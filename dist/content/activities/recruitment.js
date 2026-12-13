import { attributeFactor, known, stat } from './shared.js';
export const workers = {
    helper: { title: 'Helper', quality: 0.15, fee: 1100, charisma: 1, months: 30, gate: [] },
    laborer: { title: 'Laborer', quality: 0.25, fee: 2100, charisma: 6, months: 20, gate: [] },
    carpenter: {
        title: 'Carpenter',
        quality: 1.35,
        fee: 10000,
        charisma: 10,
        months: 44,
        gate: [known('carpenter')],
    },
    mason: {
        title: 'Mason',
        quality: 1.8,
        fee: 16000,
        charisma: 14,
        months: 55,
        gate: [known('quarry.secured')],
    },
    foreman: {
        title: 'Foreman',
        quality: 2.5,
        fee: 24000,
        charisma: 18,
        months: 65,
        gate: [known('communal')],
    },
};
export const recruitment = Object.fromEntries(Object.entries(workers).map(([id, worker]) => [
    'recruit.' + id,
    {
        title: worker.title,
        group: 'recruitment',
        progress: 'recruitment',
        worker: id,
        effort: () => 1,
        gate: worker.gate,
        modes: {
            F: () => ({ speed: 1, perStep: { gold: worker.fee } }),
            P: (c) => ({ speed: attributeFactor(c, 'CHA') / worker.months, use: { stamina: 8 }, xp: { CHA: 2 } }),
        },
        modeGate: { P: [stat('CHA', worker.charisma)] },
    },
]));
