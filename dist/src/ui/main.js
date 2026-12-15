import { renderCombat, renderOutcome } from './outcomes.js';
import { attackMs, monthMs, village } from '../../content/village.js';
import { advance } from '../game/simulation.js';
import { attack, encounter, retreat } from '../game/combat.js';
import { attributeLevel, beginLife, newWorld, recordNotice, stopActivity } from '../game/state.js';
import { clearProject, equip, selectProject, setDefault, start } from '../game/commands.js';
import { validGoal } from '../game/targets.js';
import { pinnedTrainingPlan, pinnedWork } from '../game/training-plan.js';
import { renderActivities, supportButton } from './activity-list.js';
import { actionLabel, control, duration } from './presentation.js';
import { openAction } from './panel.js';
import { devBuild } from '../build-info.js';
import { createElapsedRuntime, createStepRuntime } from '../runtime.js';
import { load, storeDevQol, storeSnapshot } from './storage.js';
import { renderStatus } from './hud.js';
import { renderGlossary, renderHero, renderHistory } from './info.js';
const $ = (id) => document.getElementById(id);
const tabNames = ['village', 'actions', 'explore', 'info'];
const infoViews = ['Hero', 'Logs', 'Glossary'];
let infoView = 'Hero';
const panel = $('action-panel');
const pinnedRow = $('pinned-work');
const pinnedTrain = $('pinned-train');
const pinnedLoop = $('pinned-loop');
const pinnedStart = $('pinned-start');
const selectedDetails = $('selected-details');
let refreshPanel;
function closePanel() {
    panel.hidden = true;
    refreshPanel = undefined;
}
$('close-action').addEventListener('click', closePanel);
const settings = document.querySelector('.village-settings');
document.addEventListener('click', (event) => {
    if (event.target instanceof Node && !settings.contains(event.target))
        settings.open = false;
});
document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || resetDialog.open)
        return;
    if (settings.open) {
        settings.open = false;
        settings.querySelector('summary')?.focus();
    }
    else
        closePanel();
});
const resetDialog = $('reset-dialog');
let tab = 'village';
let state = load();
let lastSave = 0;
let saveFailed = false;
let trainingGoal;
let trainingLoop = true;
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
    const target = state.active?.target;
    const elapsed = advance(village, state, months);
    if (trainingGoal && !state.active) {
        const finished = target && attributeLevel(state.life.xp[target.attribute]) >= target.level;
        if (finished && trainingGoal === state.pinned && !state.life.ended && !startTrainingStep())
            recordNotice(state, 'Training complete.');
        if (!state.active)
            trainingGoal = undefined;
    }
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
    const autoTraining = !!state.active && !!trainingGoal && trainingGoal === state.pinned;
    const recommendation = renderPinnedRow(autoTraining);
    $('tabs').hidden = state.life.ended || !!state.life.combat || state.city.finished;
    $('info-tabs').hidden = $('tabs').hidden || tab !== 'info';
    for (const node of $('info-tabs').children)
        node.setAttribute('aria-current', String(node.textContent === infoView));
    for (const node of document.querySelectorAll('[data-tab]'))
        node.setAttribute('aria-current', String(node.dataset.tab === tab));
    if (state.city.finished || state.life.ended) {
        return renderOutcome(screen, state, () => {
            if (beginLife(village, state)) {
                tab = 'village';
                screen.scrollTop = 0;
                redraw();
            }
        });
    }
    if (state.life.combat) {
        return renderCombat(screen, state.life.combat, () => {
            retreat(village, state);
            fight.stop();
            if (state.life.recovery)
                routine.resume(performance.now());
            redraw();
        });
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
        recommendation,
        autoTraining,
        inspect,
        encounter(id) {
            const now = performance.now();
            withRoutinePaused(now, () => {
                if (encounter(village, state, id)) {
                    trainingGoal = undefined;
                    screen.scrollTop = 0;
                    fight.start(now);
                }
            });
            redraw();
        },
        equip(id) {
            if (equip(village, state, id))
                redraw();
        },
    });
}
function inspect(id, mode) {
    refreshPanel = openAction(state, id, mode, {
        redraw, closePanel, defaultButton, begin: beginActivity,
        select(choice) {
            if (!selectProject(village, state, choice))
                return;
            trainingGoal = undefined;
            closePanel();
            redraw();
            selectedDetails.focus({ preventScroll: true });
        },
        clear() {
            clearProject(state);
            trainingGoal = undefined;
            redraw();
        },
    });
    panel.hidden = false;
}
function renderPinnedRow(autoTraining) {
    const id = state.pinned;
    pinnedRow.hidden = !id || state.life.ended || state.city.finished || !!state.life.combat;
    if (!id || pinnedRow.hidden)
        return;
    const work = pinnedWork(village, state);
    const running = state.active?.id === id;
    const recommendation = !running && !autoTraining && work ? pinnedTrainingPlan(village, state) : undefined;
    const title = actionLabel(village, state, id);
    $('pinned-title').textContent = work?.repeat ? title + ' → Lv ' + work.repeat : title;
    selectedDetails.setAttribute('aria-label', 'Selected project · ' + title + ' details');
    const drill = recommendation && village.activities[recommendation.choice.id].title;
    const estimate = $('pinned-estimate');
    estimate.textContent = autoTraining ? 'Training · ' + village.activities[state.active.id].title
        : running ? 'In progress'
            : recommendation?.direct !== undefined ? 'Train saves ≈ ' + duration(recommendation.direct - recommendation.total)
                : recommendation ? 'After +1 ≈ ' + duration(recommendation.total)
                    : work?.months != null ? 'Work ≈ ' + duration(work.months)
                        : state.life.recovery ? 'Recovering' : 'Unavailable';
    estimate.title = drill ? drill + ' · ' + estimate.textContent : estimate.textContent;
    pinnedTrain.disabled = !recommendation;
    pinnedTrain.title = drill ? 'Train for ' + title + ' · ' + drill : 'Train for ' + title;
    pinnedTrain.setAttribute('aria-label', 'Train for ' + title);
    pinnedLoop.setAttribute('aria-pressed', String(trainingLoop));
    pinnedStart.disabled = !work || running;
    pinnedStart.setAttribute('aria-label', 'Go · ' + title);
    return recommendation;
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
    if (started) {
        trainingGoal = undefined;
        routine.resume(now);
    }
    return started;
}
function startTrainingStep() {
    const step = pinnedTrainingPlan(village, state)?.choice;
    return !!step && start(village, state, step.id, step.mode, step);
}
function beginTraining() {
    const now = performance.now();
    const started = withRoutinePaused(now, startTrainingStep);
    if (started) {
        trainingGoal = trainingLoop ? state.pinned : undefined;
        routine.resume(now);
        closePanel();
    }
    else
        recordNotice(state, 'No available drill improves the estimated finish.');
    redraw();
}
pinnedTrain.addEventListener('click', beginTraining);
selectedDetails.addEventListener('click', () => {
    const id = state.pinned;
    if (!id)
        return;
    const mode = pinnedWork(village, state)?.mode ?? Object.keys(village.activities[id].modes)[0];
    inspect(id, mode);
});
pinnedLoop.addEventListener('click', () => {
    trainingLoop = !trainingLoop;
    if (!trainingLoop)
        trainingGoal = undefined;
    renderScreen();
});
pinnedStart.addEventListener('click', () => {
    const now = performance.now();
    const started = withRoutinePaused(now, () => {
        const work = pinnedWork(village, state);
        return !!work && state.active?.id !== work.id && start(village, state, work.id, work.mode, { repeat: work.repeat });
    });
    if (started) {
        trainingGoal = undefined;
        routine.resume(now);
        closePanel();
    }
    redraw();
});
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
    trainingGoal = undefined;
    routine.pause(performance.now());
    stopActivity(state);
    redraw();
});
$('reset').addEventListener('click', () => {
    settings.open = false;
    resetDialog.returnValue = '';
    resetDialog.showModal();
});
resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue !== 'reset')
        return;
    routine.stop();
    fight.stop();
    closePanel();
    trainingGoal = undefined;
    state = { ...newWorld(village), devUnlockQol: state.devUnlockQol };
    tab = 'village';
    redraw();
});
if (devBuild) {
    $('dev-speed').hidden = false;
    $('dev-qol').hidden = false;
    const unlocked = $('unlock-qol');
    unlocked.checked = !!state.devUnlockQol;
    unlocked.addEventListener('change', () => {
        withRoutinePaused(performance.now(), () => {
            state.devUnlockQol = unlocked.checked;
            storeDevQol(unlocked.checked);
            if (state.active && !validGoal(village, state, state.active)) {
                stopActivity(state);
                recordNotice(state, 'Target stopped. Requires more practice.');
            }
        });
        closePanel();
        redraw();
    });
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
