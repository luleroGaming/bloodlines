import { attackMs, monthMs, village } from '../../content/village.js';
import { devBuild } from '../build-info.js';
import { createElapsedRuntime, createStepRuntime } from '../runtime.js';
import { advance, attack, attributeLevel, availableModes, beginLife, capacity, context, encounter, equip, heroFighter, lifeEstimate, mastery, newWorld, productionAttributes, progressOf, quote, retreat, runSequence, start, threshold, viewActions, workerOutput } from './game.js';
import { attributes, materials } from './model.js';
import { readVillageSave } from './save.js';
const $ = (id) => document.getElementById(id);
const tabNames = ['town', 'training', 'territory', 'person'];
const saveKey = devBuild ? 'bloodlines-content1-dev' : 'bloodlines-content1';
const materialNames = { gold: 'Or', stamina: 'Repos', wood: 'Bois', stone: 'Pierre', ore: 'Minerai', metal: 'Métal', herb: 'Plantes' };
const materialIcons = { gold: '🪙', stamina: '🛏️', wood: '🪵', stone: '🪨', ore: '⛏️', metal: '🔩', herb: '🌿' };
const activityIcons = { town: '🔨', training: '🏋️', work: '⚙️', territory: '🧭', craft: '🛠️', recruitment: '🤝' };
const attributeNames = { STR: 'Force', DEX: 'Dextérité', END: 'Endurance', INT: 'Intelligence', CHA: 'Charisme' };
const recruitmentMethods = { P: 'Convaincre', F: 'Payer le recrutement' };
const stages = ['Village', 'Plateau', 'Vallée', 'Quartiers', 'Métropole'];
const actionDialog = $('action-dialog');
const resetDialog = $('reset-dialog');
const formatter = new Intl.NumberFormat('fr', { maximumFractionDigits: 2 });
const fmt = (n) => formatter.format(n);
function duration(months) {
    if (months <= 12)
        return fmt(months) + ' mois';
    const years = months / 12;
    return fmt(years) + (years < 2 ? ' an' : ' ans');
}
let tab = 'town';
let state = load();
let lastSave = 0;
let lastSignature = '';
function load() {
    try {
        const raw = localStorage.getItem(saveKey);
        const saved = readVillageSave(raw, village);
        if (saved)
            return saved;
        if (raw) {
            const fresh = newWorld(village);
            fresh.notice = 'Sauvegarde incompatible. Un nouveau village est prêt.';
            return fresh;
        }
    }
    catch { }
    return newWorld(village);
}
function save() {
    try {
        localStorage.setItem(saveKey, JSON.stringify(state));
    }
    catch {
        $('notice').textContent = 'Sauvegarde locale indisponible.';
    }
    lastSave = performance.now();
}
const routine = createElapsedRuntime(monthMs, months => {
    const elapsed = advance(village, state, months);
    return elapsed > 0 && !!(state.active || state.life.recovery) && !state.life.ended && !state.city.finished;
});
const fight = createStepRuntime(attackMs, () => {
    attack(village, state);
    return !!state.life.combat;
});
function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className)
        node.className = className;
    return node;
}
function control(title, click, quiet = false) {
    const button = element('button', title, quiet ? 'quiet' : '');
    button.type = 'button';
    button.addEventListener('click', click);
    return button;
}
function text(container, value) { container.append(element('p', value)); }
function redraw() { renderHud(); renderScreen(); save(); }
function switchTab(next) { tab = next; renderScreen(); }
function renderHud() {
    const cap = capacity(village, state);
    const lifeLeft = lifeEstimate(village, state) - state.life.age;
    const hud = [
        element('span', 'Vie ' + state.life.number), element('span', fmt(state.life.age / 12) + ' ans'),
        element('span', stages[state.city.tier]), element('span', fmt(state.city.population) + ' / ' + fmt(cap.total) + ' habitants'),
        element('span', 'Temps écoulé · ' + duration(state.city.time)), element('span', fmt(1000 * routine.speed / monthMs) + ' mois/s'),
    ];
    if (!state.life.ended && !state.city.finished)
        hud.splice(2, 0, element('strong', lifeLeft > 0 ? 'Vie restante estimée · ' + duration(lifeLeft) : 'Âge estimé dépassé'));
    $('hud').replaceChildren(...hud);
    $('notice').textContent = state.notice;
    const recovery = state.life.recovery;
    const active = state.active;
    const remaining = Math.max(0, recovery ? recovery.until - state.city.time : 0);
    const plan = active && quote(village, state, active.id, active.mode);
    const progress = $('active-progress');
    progress.hidden = !active || !plan?.effort;
    if (active && plan?.effort) {
        progress.max = plan.effort;
        progress.value = progressOf(state, active.id, village.activities[active.id], active.mode);
    }
    const title = state.life.combat ? 'Combat' : recovery ? 'Rétablissement' : active ? activityTitle(active.id) : 'À l’arrêt';
    $('active-title').textContent = title;
    $('active-detail').textContent = plan?.reason || (plan?.months != null ? 'Estimation · ' + duration(Math.max(0, plan.months)) : active ? 'Routine continue' : '');
    if (recovery)
        $('active-detail').textContent = fmt(recovery.remaining) + ' points de repos à restaurer · ' + duration(remaining) + ' de convalescence minimum';
    $('pause').hidden = !(state.life.combat || active || recovery);
    $('pause').textContent = (state.life.combat ? fight.paused : routine.paused) ? 'Reprendre' : 'Pause';
    $('stop').hidden = !active || !!state.life.combat;
}
function renderScreen() {
    const screen = $('screen');
    screen.replaceChildren();
    $('tabs').hidden = state.life.ended || !!state.life.combat || state.city.finished;
    for (const node of document.querySelectorAll('[data-tab]'))
        node.setAttribute('aria-current', String(node.dataset.tab === tab));
    if (state.city.finished) {
        screen.append(element('h2', 'La guilde est fondée'));
        text(screen, fmt(state.city.population) + ' habitants · ' + state.life.number + ' vies · ' + duration(state.city.time) + ' de simulation.');
        return;
    }
    if (state.life.combat) {
        renderCombat(screen);
        return;
    }
    if (state.life.ended) {
        screen.append(element('h2', 'Fin de la vie ' + state.life.number));
        text(screen, stages[state.city.tier] + ' · ' + fmt(state.city.population) + ' habitants. Les niveaux achevés, les sites et la maîtrise restent acquis.');
        const finished = Object.entries(state.city.levels).filter(([id]) => village.activities[id]?.progress === 'city');
        const partial = Object.entries(state.city.progress).filter(([, n]) => n > 0);
        for (const [id, n] of finished)
            text(screen, village.activities[id].title + ' · niveau ' + n);
        for (const [id, n] of partial)
            text(screen, village.activities[id].title + ' · ' + fmt(n) + ' étapes conservées');
        screen.append(control('Commencer la vie ' + (state.life.number + 1), () => { if (beginLife(village, state)) {
            tab = 'town';
            redraw();
        } }));
        return;
    }
    if (tab === 'town') {
        screen.append(element('h2', stages[state.city.tier]));
        const cap = capacity(village, state);
        text(screen, fmt(state.city.population) + ' habitants · ' + fmt(cap.housing) + ' logements · ' + fmt(cap.food) + ' vivres');
        text(screen, 'Guilde · ' + fmt(state.city.population) + ' / ' + fmt(village.guildPopulation) + ' habitants' + (state.city.guildAllowed ? ' · autorisée' : ''));
        actionList(screen, 'Chantiers', 'town');
        if (state.life.workers.length) {
            screen.append(element('h3', 'Votre équipe'));
            text(screen, state.life.workers.map(id => village.workers[id].title).join(' · '));
        }
        actionList(screen, 'Recrutement', 'recruitment');
    }
    else if (tab === 'territory') {
        screen.append(element('h2', 'Territoire'));
        actionList(screen, 'Reconnaissances', 'territory');
        const c = context(village, state);
        const list = element('div', '', 'village-actions');
        for (const [id, battle] of Object.entries(village.encounters)) {
            if (battle.site && !c.has(battle.site) || battle.unlock && c.has(battle.unlock))
                continue;
            const cooldown = Math.max(0, (state.life.cooldown[id] ?? 0) - state.city.time);
            const title = battle.title + (cooldown > 0 ? ' · ' + duration(cooldown) : battle.lethal ? ' · mortel' : '');
            const button = control(title, () => {
                const now = performance.now();
                const wasRunning = !routine.paused;
                routine.pause(now);
                if (encounter(village, state, id)) {
                    fight.start(now);
                    redraw();
                }
                else {
                    if (wasRunning && (state.active || state.life.recovery))
                        routine.resume(now);
                    state.notice = 'Vérifiez votre rétablissement et le délai avant de combattre.';
                    renderHud();
                }
            });
            button.classList.add('combat-action');
            if (cooldown > 0 || state.life.recovery)
                button.disabled = true;
            list.append(button);
        }
        screen.append(element('h3', 'Combats'));
        text(screen, 'Joute : essayez le combat sans risque de mort. Aucun XP, et les blessures exigent du repos.');
        screen.append(list);
        const access = materials.flatMap(id => c.quality(id) > 0 ? [materialNames[id] + ' ' + fmt(c.quality(id))] : []);
        text(screen, 'Qualité des nœuds : ' + access.join(' · '));
    }
    else if (tab === 'person') {
        screen.append(element('h2', 'Héros'));
        text(screen, 'Âge de fin de vie estimé : ' + fmt(lifeEstimate(village, state) / 12) + ' ans');
        if (state.life.hunt)
            text(screen, 'Chasse qualifiée · ' + fmt(state.life.hunt.speed) + ' captures/mois de pratique.');
        for (const attr of attributes) {
            const xp = state.life.xp[attr], level = attributeLevel(xp);
            text(screen, attributeNames[attr] + ' ' + level + ' · ' + fmt(Math.max(0, xp - threshold(level))) + '/' + fmt(threshold(level + 1) - threshold(level)) + ' XP');
        }
        const fighter = heroFighter(village, state);
        screen.append(element('h3', 'Combat'));
        text(screen, fighter.max + ' PV · ' + fighter.damage + ' dégâts · ' + fighter.armor + ' protection');
        text(screen, fmt(fighter.accuracy * 100) + ' % de chances de toucher · ' + fmt(2 * attackMs / 1000) + ' s entre deux attaques');
        actionList(screen, 'Fabrication et achat', 'craft');
        if (state.life.owned.length)
            screen.append(element('h3', 'Équipement'));
        for (const id of state.life.owned) {
            const item = village.activities[id];
            if (!item.equipment)
                continue;
            const equipped = state.life.equipped[item.equipment.slot] === id;
            screen.append(control((equipped ? 'Retirer ' : 'Équiper ') + item.title, () => { if (equip(village, state, id))
                redraw(); }, true));
        }
    }
    else {
        screen.append(element('h2', 'Activités'));
        supportControls(screen);
        actionList(screen, 'Entraînement', 'training');
        actionList(screen, 'Soutiens et travail', 'work');
        if (state.sequence.length) {
            text(screen, 'Séquence · ' + state.sequence.map(step => village.activities[step.id].title).join(' → '));
            screen.append(control('Lancer la séquence', () => {
                if (runSequence(village, state))
                    routine.resume(performance.now());
                redraw();
            }), control('Effacer la séquence', () => { state.sequence = []; state.sequenceIndex = null; redraw(); }, true));
        }
    }
}
function supportControls(screen) {
    const panel = element('section');
    panel.append(element('h3', 'Méthodes par défaut'));
    const list = element('div', '', 'support-list');
    const current = new Set(viewActions(village, state).filter(action => !action.reason).map(action => action.id));
    for (const id of materials) {
        const choices = Object.entries(village.activities).filter(([key, a]) => a.output === id && (current.has(key) || state.support[id] === key));
        if (!choices.some(([key]) => current.has(key)))
            continue;
        if (id !== 'gold' && id !== 'stamina' && choices.length < 2)
            continue;
        const name = id === 'gold' ? 'Gagner de l’or' : id === 'stamina' ? 'Se reposer' : materialNames[id];
        const label = element('label', name), select = element('select');
        for (const [key, a] of choices) {
            const option = element('option', a.title);
            option.value = key;
            select.append(option);
        }
        select.value = state.support[id] ?? '';
        select.addEventListener('change', () => {
            const now = performance.now(), wasRunning = !routine.paused;
            routine.pause(now);
            state.support[id] = select.value;
            if (wasRunning && (state.active || state.life.recovery))
                routine.resume(now);
            state.notice = 'Méthode par défaut enregistrée.';
            renderHud();
            save();
        });
        label.append(select);
        list.append(label);
    }
    panel.append(list);
    screen.append(panel);
}
function activityTitle(id) {
    const activity = village.activities[id];
    return activity.worker ? 'Recrutement · ' + activity.title : activity.title;
}
function actionLabel(id) {
    const { title, capacity } = village.activities[id];
    return capacity ? '+' + capacity.amount + ' ' + (capacity.kind === 'housing' ? 'logements' : 'vivres') : title;
}
function actionList(screen, title, group) {
    const rows = viewActions(village, state).filter(action => action.group === group);
    if (!rows.length)
        return;
    const list = element('div', '', 'village-actions');
    for (const row of rows) {
        const button = control(actionLabel(row.id), () => openAction(row.id, row.mode));
        button.classList.add('action-' + group);
        if (row.reason)
            button.classList.add('locked');
        list.append(button);
    }
    screen.append(element('h3', title), list);
}
function openAction(id, initial) {
    const body = $('action-details'), data = village.activities[id];
    let mode = initial;
    const projects = data.worker ? viewActions(village, state).filter(row => !row.reason && village.activities[row.id].progress === 'city') : [];
    let previewProject = projects.find(row => row.id === state.active?.id)
        ?? projects.find(row => row.id === 'home') ?? projects[0];
    $('action-title').textContent = activityTitle(id);
    function draw() {
        body.replaceChildren();
        const choices = availableModes(village, state, id);
        if (choices.length && !choices.includes(mode))
            mode = choices[0];
        if (data.worker && choices.length > 1) {
            const modes = element('select');
            modes.setAttribute('aria-label', 'Mode de recrutement');
            for (const key of choices) {
                const option = element('option', key === 'F' ? recruitmentMethods.F : recruitmentMethods.P);
                option.value = key;
                modes.append(option);
            }
            modes.value = mode;
            modes.addEventListener('change', () => { mode = modes.value; draw(); });
            body.append(modes);
        }
        const benefit = data.benefit || (data.opensTier ? 'Ouvre le territoire : ' + stages[data.opensTier] + '.' : data.capacity
            ? '+' + data.capacity.amount + ' ' + (data.capacity.kind === 'housing' ? 'logements' : 'vivres') + ' par niveau.'
            : data.equipment?.slot === 'weapon' ? '+' + data.equipment.amount + ' dégâts une fois équipé.'
                : data.equipment?.slot === 'armor' ? '+' + data.equipment.amount + ' protection une fois équipé.'
                    : '');
        if (benefit)
            text(body, benefit);
        if (data.worker)
            text(body, 'Aide à tous vos chantiers jusqu’à la fin de cette vie.');
        const plan = quote(village, state, id, mode);
        if (plan.reason) {
            text(body, plan.reason);
            return;
        }
        const profile = data.modes[mode](context(village, state));
        const progress = progressOf(state, id, data, mode);
        if (data.worker && mode === 'F') {
            const goldPerStep = profile.perStep?.gold;
            if (goldPerStep && plan.effort) {
                const fee = goldPerStep * plan.effort;
                const outstanding = goldPerStep * Math.max(0, plan.effort - progress);
                text(body, progress > 0 ? 'Reste à gagner · ' + fmt(outstanding) + ' or' : 'Coût unique · ' + fmt(fee) + ' or');
            }
            if (!choices.includes('P'))
                text(body, quote(village, state, id, 'P').reason);
        }
        if (plan.months != null) {
            text(body, data.worker ? 'Recrutement estimé · ' + duration(plan.months) : duration(plan.months) + ' au rythme actuel');
            if (state.life.age + plan.months > lifeEstimate(village, state))
                text(body, 'Au rythme actuel, la fin prévue dépasse votre durée de vie estimée.');
            if (data.progress === 'city' && workerOutput(village, state) > 0) {
                const solo = quote(village, state, id, mode, 0).months;
                if (solo != null && solo > plan.months)
                    text(body, 'Temps gagné avec votre équipe · ' + duration(solo - plan.months));
            }
            if (plan.effort && progress > 0)
                text(body, fmt(Math.min(100, 100 * progress / plan.effort)) + ' % ' + (data.worker ? 'du recrutement réalisé' : 'du projet réalisé'));
            if (data.worker && previewProject) {
                const preview = element('section', '', 'recruit-preview');
                const label = element('label', 'Comparer sur un chantier');
                const select = element('select');
                for (const row of projects) {
                    const option = element('option', actionLabel(row.id));
                    option.value = row.id;
                    select.append(option);
                }
                select.value = previewProject.id;
                const comparison = element('p');
                comparison.setAttribute('aria-live', 'polite');
                function compare() {
                    const project = projects.find(row => row.id === select.value);
                    if (!project)
                        return;
                    previewProject = project;
                    const crew = workerOutput(village, state);
                    const worker = village.workers[data.worker];
                    const current = quote(village, state, project.id, project.mode, crew).months;
                    const reinforced = quote(village, state, project.id, project.mode, crew + worker.quality).months;
                    comparison.textContent = current != null && reinforced != null
                        ? 'Bâtir maintenant · ' + duration(current) + ' · Recruter puis bâtir · ' + duration(plan.months + reinforced)
                        : 'Estimation indisponible avec vos méthodes de soutien.';
                }
                label.append(select);
                preview.append(label, comparison);
                body.append(preview);
                select.addEventListener('change', compare);
                compare();
            }
        }
        const breakdown = element('ul', '', 'time-breakdown');
        breakdown.setAttribute('aria-label', 'Répartition du temps');
        for (const part of [...(plan.parts ?? [])].sort((a, b) => b.weight - a.weight)) {
            const activity = village.activities[part.id], output = activity.output;
            const percent = fmt(100 * part.weight) + ' %';
            const slice = element('li', (output ? materialIcons[output] : activityIcons[activity.group]) + ' ' + percent);
            const label = (output ? materialNames[output] : activity.title) + ' · ' + percent;
            slice.title = label;
            const spoken = element('span', label, 'visually-hidden');
            const visual = element('span', slice.textContent ?? '');
            visual.setAttribute('aria-hidden', 'true');
            slice.replaceChildren(visual, spoken);
            breakdown.append(slice);
        }
        if (breakdown.children.length)
            body.append(breakdown);
        if (data.output && plan.make?.[data.output]) {
            const weight = plan.parts?.find(part => part.id === id)?.weight ?? 0;
            text(body, fmt(plan.make[data.output] * weight) + ' ' + materialNames[data.output] + ' / mois écoulé');
        }
        const gains = attributes.flatMap(attr => plan.xp?.[attr] ? [attributeNames[attr] + ' +' + fmt(plan.xp[attr])] : []);
        if (gains.length)
            text(body, 'XP / mois · ' + gains.join(' · '));
        const boosts = productionAttributes(village, state, id, mode).map(attr => attributeNames[attr]);
        if (boosts.length)
            text(body, (data.effort ? 'Accélère le travail · ' : 'Augmente la production · ') + boosts.join(', '));
        const practiced = mastery(state, id);
        const fields = element('div', '', 'village-controls');
        const xp = profile.xp;
        const trained = attributes.filter(key => !!xp?.[key]);
        let attr = trained[0];
        if (data.group === 'training' && attr && practiced < 12)
            text(body, 'Entraînement jusqu’au prochain niveau après ' + fmt(12 - practiced) + ' mois de pratique.');
        const target = element('input');
        target.type = 'number';
        target.step = '1';
        if (practiced >= 12 && attr && !data.effort) {
            const chooseAttribute = (next) => {
                attr = next;
                const current = attributeLevel(state.life.xp[next]);
                target.min = String(current + 1);
                target.value = target.min;
                if (practiced < 36)
                    target.max = target.min;
            };
            chooseAttribute(attr);
            target.setAttribute('aria-label', 'Niveau cible');
            if (trained.length > 1) {
                const picker = element('select');
                picker.setAttribute('aria-label', 'Attribut cible');
                for (const key of trained) {
                    const option = element('option', attributeNames[key]);
                    option.value = key;
                    picker.append(option);
                }
                picker.addEventListener('change', () => chooseAttribute(picker.value));
                fields.append(picker);
            }
            fields.append(element('span', 'Niveau cible'), target);
        }
        else if (practiced >= 36 && data.max) {
            target.min = String((state.city.levels[id] ?? 0) + 1);
            target.max = String(data.max(state.city.tier));
            target.value = target.min;
            target.setAttribute('aria-label', 'Dernier niveau à réaliser');
            fields.append(element('span', 'Jusqu’au niveau'), target);
        }
        function choice(targeted) {
            return { ...(targeted && attr && !data.effort ? { target: { attribute: attr, level: target.valueAsNumber } }
                    : targeted && data.max ? { repeat: target.valueAsNumber } : {}), id, mode };
        }
        function begin(targeted) {
            const next = choice(targeted);
            const now = performance.now();
            routine.pause(now);
            if (!start(village, state, id, mode, next)) {
                renderHud();
                return;
            }
            state.sequenceIndex = null;
            actionDialog.close();
            routine.resume(now);
            redraw();
        }
        fields.append(control(data.worker ? 'Recruter' : data.output ? 'Lancer cette activité' : 'Commencer', () => begin(false)));
        if (target.parentElement)
            fields.append(control('Lancer jusqu’à la cible', () => begin(true)));
        if (practiced >= 96 && (data.effort || target.parentElement))
            fields.append(control('Ajouter à la séquence', () => {
                state.sequence.push({ ...choice(!!target.parentElement), support: { ...state.support } });
                state.notice = 'Étape ajoutée à la séquence.';
                actionDialog.close();
                redraw();
            }, true));
        body.append(fields);
    }
    draw();
    actionDialog.showModal();
}
function renderCombat(screen) {
    const c = state.life.combat;
    screen.append(element('h2', village.encounters[c.id].title));
    text(screen, 'Héros ' + c.hero.hp + '/' + c.hero.max + ' PV · Adversaire ' + c.enemy.hp + '/' + c.enemy.max + ' PV');
    text(screen, 'Dégâts ' + c.hero.damage + ' · Touche ' + fmt(c.hero.accuracy * 100) + ' % · Protection ' + c.hero.armor);
    const log = element('div', '', 'combat-log');
    for (const line of c.events)
        text(log, line);
    screen.append(log, control('Battre en retraite', () => {
        retreat(village, state);
        fight.stop();
        if (state.life.recovery)
            routine.resume(performance.now());
        redraw();
    }, true));
}
$('tabs').addEventListener('click', event => {
    const button = event.target.closest('[data-tab]');
    if (button && tabNames.includes(button.dataset.tab))
        switchTab(button.dataset.tab);
});
$('pause').addEventListener('click', () => {
    const clock = state.life.combat ? fight : routine, now = performance.now();
    if (clock.paused)
        clock.resume(now);
    else
        clock.pause(now);
    renderHud();
    save();
});
$('stop').addEventListener('click', () => {
    routine.pause(performance.now());
    state.active = null;
    state.sequenceIndex = null;
    redraw();
});
$('reset').addEventListener('click', () => resetDialog.showModal());
resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue !== 'reset')
        return;
    routine.stop();
    fight.stop();
    state = newWorld(village);
    tab = 'town';
    redraw();
});
if (devBuild) {
    $('dev-speed').hidden = false;
    $('fast').addEventListener('change', event => {
        routine.setSpeed(event.target.checked ? 100 : 1, performance.now());
        renderHud();
    });
}
document.addEventListener('visibilitychange', () => {
    if (!document.hidden)
        return;
    const now = performance.now();
    routine.pause(now);
    fight.pause(now);
    save();
    renderHud();
});
setInterval(() => {
    const now = performance.now();
    if (routine.paused && fight.paused)
        return;
    if (state.life.combat) {
        fight.update(now);
        if (state.life.recovery)
            routine.resume(now);
    }
    else
        routine.update(now);
    renderHud();
    const cooling = Object.entries(state.life.cooldown).filter(([, until]) => until > state.city.time).map(([id]) => id);
    const signature = JSON.stringify([state.city.month, state.city.tier, state.life.ended, state.city.finished, state.active, state.life.combat, state.life.recovery === null, cooling]);
    if (signature !== lastSignature && !actionDialog.open && document.activeElement?.tagName !== 'SELECT') {
        lastSignature = signature;
        renderScreen();
    }
    if (now - lastSave > 1000 || routine.paused && fight.paused)
        save();
}, 70);
renderHud();
renderScreen();
