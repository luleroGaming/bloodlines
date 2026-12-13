import { projectTitle } from '../../content/names.js';
import { attackMs, monthMs, village } from '../../content/village.js';
import { advance } from '../game/simulation.js';
import { attack, encounter, encounterStatus, retreat } from '../game/combat.js';
import { beginLife, capacity, context, finishedThisLife, remainingLife, newWorld, stopActivity } from '../game/state.js';
import { equip, setDefault, start } from '../game/commands.js';
import { activeProgress } from '../game/planning.js';
import { viewActions } from '../game/eligibility.js';
import { materials } from '../game/model.js';
import { actionLabel, actionIcon, activityTitle, addButtonIcon, attributeNames, control, duration, element, fmt, materialNames, stages, text } from './presentation.js';
import { openAction } from './panel.js';
import { devBuild } from '../build-info.js';
import { createElapsedRuntime, createStepRuntime } from '../runtime.js';
import { readVillageSave } from '../save.js';
import { renderGlossary, renderHero, renderHistory } from './info.js';
const $ = (id) => document.getElementById(id);
const tabNames = ['town', 'training', 'territory', 'person'];
const saveKey = devBuild ? 'bloodlines-content1-dev' : 'bloodlines-content1';
const infoViews = ['Hero', 'Logs', 'Glossary'];
let infoView = 'Hero';
const panel = $('action-panel');
let refreshPanel;
function closePanel() {
    panel.hidden = true;
    refreshPanel = undefined;
    $('pin').onclick = null;
}
$('close-action').addEventListener('click', closePanel);
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !resetDialog.open)
        closePanel();
});
const resetDialog = $('reset-dialog');
let tab = 'town';
let state = load();
let lastSave = 0;
let lastSignature = '';
let lastNotice = '';
let noticeTimer;
function showNotice(message) {
    if (message === lastNotice)
        return;
    lastNotice = message;
    window.clearTimeout(noticeTimer);
    const notice = $('notice');
    notice.textContent = message;
    if (message && (state.active || state.life.combat || state.life.recovery)) {
        noticeTimer = window.setTimeout(() => { notice.textContent = ''; }, 3500);
    }
}
function load() {
    try {
        const raw = localStorage.getItem(saveKey);
        const saved = readVillageSave(raw, village);
        if (saved)
            return saved;
        if (raw) {
            const fresh = newWorld(village);
            fresh.notice = 'Old save. New village.';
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
        showNotice('Save failed.');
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
function redraw() { renderHud(); renderScreen(); refreshPanel?.(); save(); }
function switchTab(next) {
    if (next !== tab || (!panel.hidden && !$('screen').getClientRects().length))
        closePanel();
    tab = next;
    renderScreen();
    $('screen').scrollTop = 0;
}
function countdown(months) {
    const seconds = Math.ceil(months * monthMs / (1000 * routine.speed));
    const minutes = Math.floor(seconds / 60);
    const pad = (n) => String(n).padStart(2, '0');
    return '≈ ' + (minutes >= 60 ? Math.floor(minutes / 60) + ':' : '') + pad(minutes % 60) + ':' + pad(seconds % 60);
}
function renderHud() {
    const lifeLeft = remainingLife(village, state);
    $('life-number').textContent = 'Life ' + state.life.number;
    $('age').textContent = fmt(state.life.age / 12) + ' yr';
    $('life-label').textContent = lifeLeft < 0 ? 'Past estimate' : 'Est. left';
    $('life-left').textContent = state.life.ended || state.city.finished ? '—' : duration(Math.abs(lifeLeft));
    $('clock-speed').textContent = fmt(1000 * routine.speed / monthMs) + ' mo/s';
    $('elapsed').textContent = 'Elapsed · ' + duration(state.city.time);
    showNotice(state.notice);
    const recovery = state.life.recovery;
    const active = state.active;
    const remaining = Math.max(0, recovery ? recovery.until - state.city.time : 0);
    const plan = activeProgress(village, state);
    const progress = $('active-progress');
    const target = active?.target;
    const months = plan?.months;
    progress.hidden = months == null;
    $('time-left').textContent = months == null ? '' : countdown(months);
    if (plan?.bar) {
        progress.max = plan.bar.max;
        progress.value = plan.bar.value;
    }
    const title = state.life.combat ? 'Combat' : recovery ? 'Healing' : active ? nextTitle(active.id) : 'Idle';
    $('active-title').textContent = title;
    $('active-detail').textContent = plan?.reason || (target ? attributeNames[target.attribute] + ' · Lv ' + target.level
        : plan?.months != null ? '≈ ' + duration(Math.max(0, plan.months)) : active ? 'Ongoing' : '');
    if (recovery)
        $('active-detail').textContent = fmt(recovery.remaining) + ' rest · ' + duration(remaining) + ' min.';
    $('pause').hidden = !(state.life.combat || active || recovery);
    const paused = state.life.combat ? fight.paused : routine.paused;
    $('pause').textContent = paused ? '▶' : 'Ⅱ';
    $('pause').title = paused ? 'Resume' : 'Pause';
    $('pause').setAttribute('aria-label', $('pause').title);
    $('stop').hidden = !active || !!state.life.combat;
}
function renderScreen() {
    if (state.life.combat || state.life.ended || state.city.finished)
        closePanel();
    const screen = $('screen');
    screen.replaceChildren();
    $('tabs').hidden = state.life.ended || !!state.life.combat || state.city.finished;
    $('info-tabs').hidden = $('tabs').hidden || tab !== 'person';
    for (const node of $('info-tabs').children)
        node.setAttribute('aria-current', String(node.textContent === infoView));
    for (const node of document.querySelectorAll('[data-tab]'))
        node.setAttribute('aria-current', String(node.dataset.tab === tab));
    if (state.city.finished) {
        screen.append(element('h2', 'Guild founded!'));
        text(screen, fmt(state.city.population) + ' people · ' + state.life.number + ' lives · ' + duration(state.city.time) + '.');
        renderHistory(screen, state);
        return;
    }
    if (state.life.combat) {
        renderCombat(screen);
        return;
    }
    if (state.life.ended) {
        const summary = element('section', '', 'life-summary');
        summary.append(element('h2', "You're DEAD!"));
        const finished = Array.from(finishedThisLife(state), ([id, level]) => projectTitle(village.activities[id], level));
        text(summary, 'Finished projects · ' + (finished.join(' · ') || 'None'));
        summary.append(control('Next life · ' + (state.life.number + 1), () => { if (beginLife(village, state)) {
            tab = 'town';
            screen.scrollTop = 0;
            redraw();
        } }));
        screen.append(summary);
        screen.scrollTop = 0;
        renderHistory(screen, state);
        return;
    }
    if (tab === 'town') {
        if (state.city.tier > 0)
            screen.append(element('h3', stages[state.city.tier]));
        const cap = capacity(village, state);
        const stats = element('p', '', 'town-stats');
        for (const [label, value] of [['People', state.city.population], ['Housing', cap.housing], ['Food', cap.food]]) {
            const stat = element('span', label + ' ');
            stat.append(element('strong', label === 'People' ? value + '/' + cap.total : String(value)));
            stats.append(stat);
        }
        screen.append(stats);
        actionList(screen, 'Build', 'town');
        if (state.life.workers.length) {
            screen.append(element('h3', 'Crew'));
            text(screen, state.life.workers.map(id => village.workers[id].title).join(' · '));
        }
        actionList(screen, 'Recruit', 'recruitment');
    }
    else if (tab === 'territory') {
        actionList(screen, 'Places', 'territory');
        const c = context(village, state);
        const list = element('div', '', 'village-actions');
        for (const [id, battle] of Object.entries(village.encounters)) {
            const status = encounterStatus(village, state, id);
            if (!status)
                continue;
            const { cooldown } = status;
            const title = battle.title + (cooldown > 0 ? ' · ' + duration(cooldown) : battle.lethal ? ' · lethal' : '');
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
                    renderHud();
                }
            });
            addButtonIcon(button, '⚔️');
            button.classList.add('combat-action');
            button.disabled = !status.available;
            list.append(button);
        }
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', 'Fights');
        text(screen, 'Spar · no death, no XP. Can get hurt.');
        screen.append(list);
        const access = materials.flatMap(id => c.quality(id) > 0 ? [materialNames[id] + ' ' + fmt(c.quality(id))] : []);
        text(screen, 'Resources · ' + access.join(' · '));
    }
    else if (tab === 'person') {
        if (infoView === 'Logs')
            return renderHistory(screen, state);
        if (infoView === 'Glossary')
            return renderGlossary(screen);
        renderHero(screen, state);
    }
    else {
        actionList(screen, 'Train', 'training');
        actionList(screen, 'Work and rest', 'work');
        actionList(screen, 'Get gear', 'craft');
        const gear = element('div', '', 'village-actions');
        for (const id of state.life.owned) {
            const item = village.activities[id];
            if (!item.equipment)
                continue;
            const equipped = state.life.equipped[item.equipment.slot] === id;
            gear.append(control((equipped ? 'Remove ' : 'Equip ') + item.title, () => { if (equip(village, state, id))
                redraw(); }, true));
        }
        if (gear.childElementCount)
            screen.append(gear);
    }
}
function beginActivity(choice) {
    const now = performance.now(), running = !routine.paused;
    routine.pause(now);
    const started = start(village, state, choice.id, choice.mode, choice);
    if (started || running && (state.active || state.life.recovery))
        routine.resume(now);
    return started;
}
function defaultButton(id) {
    const output = village.activities[id].output;
    const selected = state.support[output] === id;
    const action = (selected ? 'Default ' : 'Set default ') + materialNames[output].toLowerCase();
    const label = action + ' · ' + activityTitle(id);
    const button = control(selected ? '★' : '☆', () => {
        if (selected)
            return;
        const now = performance.now(), running = !routine.paused;
        routine.pause(now);
        setDefault(village, state, id);
        if (running && (state.active || state.life.recovery))
            routine.resume(now);
        redraw();
    }, true);
    button.classList.add('default-star');
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(selected));
    return button;
}
const nextTitle = (id) => actionLabel(village, state, id);
function actionList(screen, title, group) {
    const rows = viewActions(village, state, group);
    if (!rows.length)
        return;
    const list = element('div', '', 'village-actions');
    for (const row of rows) {
        const button = control(nextTitle(row.id), () => {
            refreshPanel = openAction(state, row.id, row.mode, { redraw, closePanel, defaultButton, begin: beginActivity });
            panel.hidden = false;
            button.scrollIntoView({ block: 'nearest' });
        });
        addButtonIcon(button, actionIcon(row.id), state.pinned === row.id ? 'Pinned' : row.reason ? 'Locked' : undefined);
        button.classList.add('action-' + group);
        if (row.reason)
            button.classList.add('locked');
        if (group === 'work' && !row.reason) {
            const pair = element('div', '', 'work-choice');
            pair.append(button, defaultButton(row.id));
            list.append(pair);
        }
        else
            list.append(button);
    }
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', title);
    screen.append(list);
}
function renderCombat(screen) {
    const c = state.life.combat;
    screen.append(element('h2', village.encounters[c.id].title));
    text(screen, 'Hero ' + c.hero.hp + '/' + c.hero.max + ' HP · Foe ' + c.enemy.hp + '/' + c.enemy.max + ' HP');
    text(screen, 'Damage ' + c.hero.damage + ' · Hit ' + fmt(c.hero.accuracy * 100) + '% · Armor ' + c.hero.armor);
    const log = element('div', '', 'combat-log');
    for (const line of c.events)
        text(log, line);
    screen.append(log, control('Flee', () => {
        retreat(village, state);
        fight.stop();
        if (state.life.recovery)
            routine.resume(performance.now());
        redraw();
    }, true));
}
for (const view of infoViews) {
    $('info-tabs').append(control(view, () => {
        infoView = view;
        switchTab('person');
    }));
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
    redraw();
});
$('stop').addEventListener('click', () => {
    routine.pause(performance.now());
    stopActivity(state);
    redraw();
});
$('reset').addEventListener('click', () => resetDialog.showModal());
resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue !== 'reset')
        return;
    routine.stop();
    fight.stop();
    closePanel();
    state = newWorld(village);
    tab = 'town';
    redraw();
});
if (devBuild) {
    $('dev-speed').hidden = false;
    $('fast').addEventListener('change', event => {
        routine.setSpeed(event.target.checked ? 100 : 1, performance.now());
        redraw();
    });
}
document.addEventListener('visibilitychange', () => {
    if (!document.hidden)
        return;
    const now = performance.now();
    routine.pause(now);
    fight.pause(now);
    redraw();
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
    const finishedStep = !state.active || state.life.ended || state.city.finished;
    if (signature !== lastSignature && (finishedStep || document.activeElement?.tagName !== 'SELECT' && !panel.matches(':active'))) {
        lastSignature = signature;
        renderScreen();
        refreshPanel?.();
    }
    if (now - lastSave > 1000 || routine.paused && fight.paused)
        save();
}, 70);
renderHud();
renderScreen();
