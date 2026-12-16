import { renderCombat, renderOutcome } from './outcomes.js';
import { attackMs, monthMs, village } from '../../content/village.js';
import { advance } from '../game/simulation.js';
import { attack, encounter, retreat } from '../game/combat.js';
import { attributeLevel, beginLife, newWorld, recordNotice, stopActivity } from '../game/state.js';
import { equip, setDefault, start, startReason } from '../game/commands.js';
import { validGoal } from '../game/targets.js';
import { nextEducationStep, planForecastKey } from '../game/plan-forecast.js';
import { educationCache } from './education-cache.js';
import { addToPlan, moveInPlan, removeFromPlan } from '../game/plan.js';
import { orderTitle, renderPlan } from './plan-view.js';
import { renderActivities, supportButton } from './activity-list.js';
import { control } from './presentation.js';
import { openAction } from './panel.js';
import { devBuild } from '../build-info.js';
import { createElapsedRuntime, createStepRuntime } from '../runtime.js';
import { load, storeDevQol, storeSnapshot } from './storage.js';
import { renderStatus } from './hud.js';
import { renderGlossary, renderHero, renderHistory } from './info.js';
const $ = (id) => document.getElementById(id);
const tabNames = ['build', 'explore', 'prep', 'plan', 'info'];
const infoViews = ['Hero', 'Logs', 'Glossary'];
let infoView = 'Hero';
const panel = $('action-panel');
const planControls = $('plan-controls');
const planStart = $('plan-start');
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
let tab = 'build';
let state = load();
let lastSave = 0;
let saveFailed = false;
let education;
const forecasts = educationCache(village);
let paintedPlan = '';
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
    if (education && !state.active) {
        const finished = target && attributeLevel(state.life.xp[target.attribute]) >= target.level;
        if (!finished || state.life.ended || state.city.finished)
            education = undefined;
        else if (!continueEducation())
            recordNotice(state, 'Training complete.');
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
    const showPlan = tab === 'plan' && !state.life.combat && !state.life.ended && !state.city.finished;
    screen.classList.toggle('plan-screen', showPlan);
    planControls.hidden = !showPlan || !state.plan?.length;
    if (!showPlan) {
        paintedPlan = '';
        screen.replaceChildren();
    }
    $('tabs').hidden = state.life.ended || !!state.life.combat || state.city.finished;
    $('info-tabs').hidden = $('tabs').hidden || tab !== 'info';
    for (const node of $('info-tabs').children)
        node.setAttribute('aria-current', String(node.textContent === infoView));
    for (const node of document.querySelectorAll('[data-tab]'))
        node.setAttribute('aria-current', String(node.dataset.tab === tab));
    if (state.city.finished || state.life.ended) {
        return renderOutcome(screen, state, () => {
            if (beginLife(village, state)) {
                tab = 'build';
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
    if (showPlan) {
        renderPlanScreen(screen);
        return;
    }
    if (tab === 'info') {
        if (infoView === 'Logs')
            return renderHistory(screen, state);
        if (infoView === 'Glossary')
            return renderGlossary(screen);
        return renderHero(screen, state);
    }
    if (tab === 'plan')
        return;
    renderActivities(screen, state, tab, {
        defaultButton,
        inspect,
        encounter(id) {
            const now = performance.now();
            withRoutinePaused(now, () => {
                if (encounter(village, state, id)) {
                    education = undefined;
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
            if (!addToPlan(village, state, choice))
                return;
            planChanged();
            switchTab('plan');
        },
        viewPlan() {
            closePanel();
            switchTab('plan');
        },
    });
    panel.hidden = false;
}
function planChanged() {
    education = undefined;
    forecasts.invalidate();
    closePanel();
    redraw();
}
function renderPlanScreen(screen) {
    const orders = state.plan ?? [];
    const first = orders[0];
    const reason = first ? startReason(village, state, first) : '';
    const label = first ? orderTitle(state, first) : '';
    planStart.disabled = !first || !!reason || state.active?.id === first?.id;
    planStart.setAttribute('aria-label', first ? 'Start ' + label : 'Start next');
    const next = $('plan-next');
    if (next.textContent !== label) {
        next.textContent = label;
        next.title = label;
    }
    const forecast = first ? forecasts.read(state) : undefined;
    const key = JSON.stringify([orders, orders.map((order) => orderTitle(state, order)),
        !!state.active, !!education, !!state.life.recovery, reason, forecasts.revision]);
    if (key === paintedPlan)
        return;
    paintedPlan = key;
    const scroll = screen.scrollTop;
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.planFocus : undefined;
    screen.replaceChildren();
    renderPlan(screen, state, forecast, !!education, {
        train: beginTraining,
        add: () => switchTab('build'),
        inspect: (order) => inspect(order.id, order.mode),
        move(index, offset) {
            moveInPlan(state, index, offset);
            planChanged();
        },
        remove(id) {
            removeFromPlan(state, id);
            planChanged();
        },
    });
    screen.scrollTop = scroll;
    if (focused) {
        const buttons = Array.from(screen.querySelectorAll('[data-plan-focus]'));
        const target = buttons.find((button) => button.dataset.planFocus === focused && !button.disabled)
            ?? buttons.find((button) => button.dataset.planFocus === focused.split('/')[0]);
        target?.focus({ preventScroll: true });
    }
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
        education = undefined;
        routine.resume(now);
    }
    return started;
}
function continueEducation() {
    const key = planForecastKey(state);
    if (!education) {
        const preview = forecasts.read(state);
        if (preview)
            education = { steps: [...preview.steps], endKey: preview.endKey };
    }
    const expected = education?.steps[0]?.key ?? education?.endKey;
    let choice;
    if (expected === key)
        choice = education?.steps.shift()?.choice;
    else {
        choice = nextEducationStep(village, state)?.choice;
        education = { steps: [], endKey: '' };
    }
    if (choice && start(village, state, choice.id, choice.mode, choice))
        return true;
    education = undefined;
    return false;
}
function beginTraining() {
    const now = performance.now();
    const started = withRoutinePaused(now, () => !state.active && continueEducation());
    if (started) {
        routine.resume(now);
        closePanel();
    }
    redraw();
}
planStart.addEventListener('click', () => {
    const now = performance.now();
    const started = withRoutinePaused(now, () => {
        const work = state.plan?.[0];
        return !!work && state.active?.id !== work.id && start(village, state, work.id, work.mode, work);
    });
    if (started) {
        education = undefined;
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
    education = undefined;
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
    education = undefined;
    state = { ...newWorld(village), devUnlockQol: state.devUnlockQol };
    tab = 'build';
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
