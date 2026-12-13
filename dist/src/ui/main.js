import { projectTitle } from '../../content/names.js';
import { attackMs, monthMs, village } from '../../content/village.js';
import { advance } from '../game/simulation.js';
import { attack, encounter, retreat } from '../game/combat.js';
import { beginLife, finishedThisLife, newWorld, stopActivity } from '../game/state.js';
import { equip, setDefault, start } from '../game/commands.js';
import { renderActivities, supportButton } from './activity-list.js';
import { control, duration, element, fmt, text } from './presentation.js';
import { openAction } from './panel.js';
import { devBuild } from '../build-info.js';
import { createElapsedRuntime, createStepRuntime } from '../runtime.js';
import { load, storeSnapshot } from './storage.js';
import { renderStatus } from './hud.js';
import { renderGlossary, renderHero, renderHistory } from './info.js';
const $ = (id) => document.getElementById(id);
const tabNames = ['village', 'actions', 'explore', 'info'];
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
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !resetDialog.open)
        closePanel();
});
const resetDialog = $('reset-dialog');
let tab = 'village';
let state = load();
let lastSave = 0;
let saveFailed = false;
function save() {
    lastSave = performance.now();
    const failed = !storeSnapshot(state);
    if (failed !== saveFailed) {
        saveFailed = failed;
        renderHud();
    }
}
function renderHud() {
    renderStatus(state, routine.speed, state.life.combat ? fight.paused : routine.paused, saveFailed);
}
let lastSignature = '';
const routine = createElapsedRuntime(monthMs, (months) => {
    const elapsed = advance(village, state, months);
    return elapsed > 0 && !!(state.active || state.life.recovery) && !state.life.ended && !state.city.finished;
});
const fight = createStepRuntime(attackMs, () => {
    attack(village, state);
    return !!state.life.combat;
});
function redraw() {
    renderHud();
    renderScreen();
    refreshPanel?.();
    save();
}
function switchTab(next) {
    if (next !== tab || (!panel.hidden && !$('screen').getClientRects().length))
        closePanel();
    tab = next;
    renderScreen();
    $('screen').scrollTop = 0;
}
function renderScreen() {
    if (state.life.combat || state.life.ended || state.city.finished)
        closePanel();
    const screen = $('screen');
    screen.replaceChildren();
    $('tabs').hidden = state.life.ended || !!state.life.combat || state.city.finished;
    $('info-tabs').hidden = $('tabs').hidden || tab !== 'info';
    for (const node of $('info-tabs').children)
        node.setAttribute('aria-current', String(node.textContent === infoView));
    for (const node of document.querySelectorAll('[data-tab]'))
        node.setAttribute('aria-current', String(node.dataset.tab === tab));
    if (state.city.finished) {
        screen.append(element('h2', 'Guild founded!'));
        text(screen, fmt(state.city.population) +
            ' people · ' +
            state.life.number +
            ' lives · ' +
            duration(state.city.time) +
            '.');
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
        summary.append(control('Next life · ' + (state.life.number + 1), () => {
            if (beginLife(village, state)) {
                tab = 'village';
                screen.scrollTop = 0;
                redraw();
            }
        }));
        screen.append(summary);
        screen.scrollTop = 0;
        renderHistory(screen, state);
        return;
    }
    if (tab === 'info') {
        if (infoView === 'Logs')
            return renderHistory(screen, state);
        if (infoView === 'Glossary')
            return renderGlossary(screen);
        return renderHero(screen, state);
    }
    renderActivities(screen, state, tab, {
        defaultButton,
        inspect(id, mode) {
            refreshPanel = openAction(state, id, mode, { redraw, closePanel, defaultButton, begin: beginActivity });
            panel.hidden = false;
        },
        encounter(id) {
            const now = performance.now();
            withRoutinePaused(now, () => {
                if (encounter(village, state, id))
                    fight.start(now);
            });
            redraw();
        },
        equip(id) {
            if (equip(village, state, id))
                redraw();
        },
    });
}
// Account for elapsed work before a command changes rates or replaces the activity.
function withRoutinePaused(now, change) {
    const wasRunning = !routine.paused;
    routine.pause(now);
    const result = change();
    if (wasRunning && (state.active || state.life.recovery))
        routine.resume(now);
    return result;
}
function defaultButton(id) {
    return supportButton(state, id, () => {
        withRoutinePaused(performance.now(), () => {
            setDefault(village, state, id);
        });
        redraw();
    });
}
function beginActivity(choice) {
    const now = performance.now();
    const started = withRoutinePaused(now, () => start(village, state, choice.id, choice.mode, choice));
    if (started)
        routine.resume(now);
    return started;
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
        switchTab('info');
    }));
}
$('tabs').addEventListener('click', (event) => {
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
$('reset').addEventListener('click', () => {
    resetDialog.returnValue = '';
    resetDialog.showModal();
});
resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue !== 'reset')
        return;
    routine.stop();
    fight.stop();
    closePanel();
    state = newWorld(village);
    tab = 'village';
    redraw();
});
if (devBuild) {
    $('dev-speed').hidden = false;
    $('fast').addEventListener('change', (event) => {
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
    const cooling = Object.entries(state.life.cooldown)
        .filter(([, until]) => until > state.city.time)
        .map(([id]) => id);
    const signature = JSON.stringify([
        state.city.month,
        state.city.tier,
        state.life.ended,
        state.city.finished,
        state.active,
        state.life.combat,
        state.life.recovery === null,
        cooling,
    ]);
    const finishedStep = !state.active || state.life.ended || state.city.finished;
    if (signature !== lastSignature &&
        (finishedStep || (document.activeElement?.tagName !== 'SELECT' && !panel.matches(':active')))) {
        lastSignature = signature;
        renderScreen();
        refreshPanel?.();
    }
    if (now - lastSave > 1000 || (routine.paused && fight.paused))
        save();
}, 70);
renderHud();
renderScreen();
