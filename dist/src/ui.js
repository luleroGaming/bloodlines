import { activities, budget, endingDetail, endingTitle, inheritanceSummary, monthMs, places, resources, skillCap, skills, skillXPPerMonth, tools, xpPerLevel } from '../content/world.js';
import { game } from './playtest.js';
import { loadGame, storeGame } from './save.js';
import { createRuntime } from './runtime.js';
import { devBuild } from './build-info.js';
import { actionGroups, actionView, achievementView, encounterView, locationDescription } from './views.js';
const { advanceMonth, cancel, endLife, isFinished, newGame, nextLife, offer, skillIds, skillLevel, start } = game;
const settingsKey = 'bloodlines-show-completed';
const get = (id) => document.getElementById(id);
const progress = get('activity-progress');
const trainingDialog = get('training');
const target = get('target');
const endDialog = get('confirm-end');
const resetDialog = get('confirm-reset');
const showCompleted = get('show-completed');
const statsMenu = get('stats-menu');
const settingsMenu = get('settings-menu');
const layoutChoice = get('layout-choice');
const trainingForm = get('training-form');
const trainingControls = get('training-controls');
const trainingTitle = get('training-title');
const trainingDetail = get('training-detail');
const trainingEstimate = get('estimate');
const footer = get('action-footer');
const narrowScreen = matchMedia('(max-width: 760px)');
const views = [
    { tab: get('actions-tab'), panel: get('scene') },
    { tab: get('skills-tab'), panel: get('skills-panel') },
    { tab: get('achievements-tab'), panel: get('achievements-panel') },
];
let viewIndex = 0;
function readPreference(key) {
    try {
        return localStorage.getItem(key);
    }
    catch {
        return null;
    }
}
function writePreference(key, value) {
    try {
        localStorage.setItem(key, value);
    }
    catch { }
}
const savedLayout = readPreference('bloodlines-layout');
layoutChoice.value = savedLayout === 'cards' || savedLayout === 'compact' ? savedLayout : 'auto';
showCompleted.checked = readPreference(settingsKey) === 'true';
const actionButtons = new Map();
const visibleActions = new Map();
let layout;
let selection = null;
function load() {
    try {
        const { state: loaded, status } = loadGame(localStorage);
        if (status === 'loaded')
            get('save-status').textContent = 'Saved on this device';
        if (status === 'invalid')
            get('save-status').textContent = 'Previous save could not be loaded.';
        return loaded;
    }
    catch {
        get('save-status').textContent = 'Previous save could not be loaded.';
        return newGame();
    }
}
let state = load();
const runtime = createRuntime(monthMs, () => {
    const result = advanceMonth(state);
    return { result, running: !!state.life.active };
});
let trainingId = null;
if (devBuild) {
    const devOptions = get('dev-options');
    const speedKey = 'bloodlines-dev-fast-clock';
    const fast = element('input');
    fast.type = 'checkbox';
    fast.checked = readPreference(speedKey) === 'true';
    const label = element('label');
    label.append(fast, document.createTextNode(' 100× game speed'));
    devOptions.append(label);
    devOptions.hidden = false;
    if (fast.checked)
        runtime.setSpeed(100, performance.now());
    fast.addEventListener('change', () => {
        const now = performance.now();
        runtime.setSpeed(fast.checked ? 100 : 1, now);
        writePreference(speedKey, String(fast.checked));
        renderStatus();
        renderActivity(now);
    });
}
showCompleted.addEventListener('change', () => {
    writePreference(settingsKey, String(showCompleted.checked));
    renderScene();
});
statsMenu.addEventListener('toggle', () => {
    if (statsMenu.open)
        settingsMenu.open = false;
});
settingsMenu.addEventListener('toggle', () => {
    if (settingsMenu.open)
        statsMenu.open = false;
});
function applyLayout() {
    const choice = layoutChoice.value;
    const next = choice === 'compact' || (choice === 'auto' && narrowScreen.matches) ? 'compact' : 'cards';
    if (next === layout)
        return;
    layout = next;
    document.body.dataset.layout = layout;
    const footerHadFocus = footer.contains(document.activeElement);
    if (layout === 'cards')
        closeSelection();
    renderScene();
    renderActivity();
    if (layout === 'cards' && footerHadFocus)
        get('scene').focus({ preventScroll: true });
}
layoutChoice.addEventListener('change', () => {
    writePreference('bloodlines-layout', layoutChoice.value);
    applyLayout();
});
narrowScreen.addEventListener('change', applyLayout);
function selectView(next) {
    if (viewIndex === next)
        return;
    closeSelection();
    viewIndex = next;
    views.forEach(({ tab, panel }, index) => {
        const active = index === viewIndex;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panel.hidden = !active;
    });
    get('play-area').scrollTop = 0;
}
views.forEach(({ tab }, index) => {
    tab.addEventListener('click', () => selectView(index));
    tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowLeft')
            next = (index + views.length - 1) % views.length;
        else if (event.key === 'ArrowRight')
            next = (index + 1) % views.length;
        else if (event.key === 'Home')
            next = 0;
        else if (event.key === 'End')
            next = views.length - 1;
        else
            return;
        event.preventDefault();
        selectView(next);
        views[next].tab.focus();
    });
});
new ResizeObserver(() => {
    document.body.style.setProperty('--action-footer-height', footer.hidden ? '0px' : footer.offsetHeight + 'px');
}).observe(footer);
function save() {
    try {
        storeGame(localStorage, state);
        get('save-status').textContent = 'Saved on this device';
    }
    catch {
        get('save-status').textContent = 'Local save unavailable';
    }
}
function say(message) {
    get('notice').textContent = message;
}
function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className)
        node.className = className;
    return node;
}
function button(text, click) {
    const node = element('button', text);
    node.type = 'button';
    node.addEventListener('click', click);
    return node;
}
function monthsText(months) {
    return months + (months === 1 ? ' month' : ' months');
}
function titleOf(assignment) {
    const { title } = actionView(state, assignment);
    return assignment.id === 'travel' ? 'Travel to ' + title : title;
}
function begin(assignment) {
    if (!start(state, assignment))
        return;
    closeSelection();
    runtime.start(performance.now());
    say('');
    save();
    render();
    get('pause').focus();
}
function renderStatus() {
    const { life } = state;
    const fields = [
        ['Life', String(life.number)],
        ['Time left', monthsText(budget - life.age)],
        ['Game speed', '1 mo / ' + monthMs / (1000 * runtime.speed) + ' s'],
        ['Coins', String(life.coins)],
        ['Standing', String(life.standing)],
    ];
    get('status').replaceChildren(...fields.map(([label, value]) => {
        const field = element('div');
        field.append(element('dt', label), element('dd', value));
        return field;
    }));
    get('end-life').hidden = life.ended || isFinished(state);
}
function renderProgressViews() {
    const { life } = state;
    const { earned, next } = achievementView(state);
    const rows = earned.map(title => element('li', title, 'earned'));
    if (next) {
        const row = element('li', '', 'next-achievement');
        row.append(element('strong', 'Next: ' + next.title), element('p', next.hint));
        rows.push(row);
    }
    get('records').replaceChildren(...rows);
    get('skills').replaceChildren(...skillIds.map(id => {
        const xp = life.xp[id];
        const row = element('div', '', 'skill');
        const label = element('span', skills[id] + ' ' + skillLevel(xp));
        const capped = skillLevel(xp) >= skillCap;
        const total = element('span', capped ? 'Level cap' : xp % xpPerLevel + '/' + xpPerLevel + ' XP');
        const bar = element('progress');
        bar.max = xpPerLevel;
        bar.value = capped ? xpPerLevel : xp % xpPerLevel;
        bar.setAttribute('aria-label', skills[id] + (capped ? ' level cap reached' : ' XP toward next level'));
        row.append(label, total, bar);
        return row;
    }));
    if (life.tools.length)
        get('skills').append(element('p', 'Tools this life: ' + life.tools.map(tool => tools[tool]).join(', ') + '.'));
}
function appendActionDetails(container, { assignment, detail, title, completed, lasting }, footerControls) {
    const profile = offer(state, assignment);
    if (footerControls && !profile.reason && assignment.id !== 'travel' && activities[assignment.id].kind === 'training') {
        if (trainingId !== assignment.id)
            configureTraining(assignment.id);
        trainingForm.setAttribute('method', 'post');
        container.append(element('p', detail), trainingForm);
        footerControls.append(trainingControls);
        updateEstimate();
        return;
    }
    const duration = profile.months === null ? 'Training' : monthsText(Math.ceil(profile.months));
    const material = profile.material;
    const resource = material && resources[material.resource].label;
    const cost = element('span', completed ? 'Completed' : duration + (material ? ' · ' + material.amount + ' ' + resource : ''), 'cost');
    container.append(cost, element('p', detail));
    if (lasting)
        container.append(element('p', 'Persists across lives', 'lasting-label'));
    if (completed || !profile.skill)
        return;
    const skill = skills[profile.skill];
    const xpRoom = skillCap * xpPerLevel - state.life.xp[profile.skill];
    const skillDetail = xpRoom === 0 ? skill + ' · Level cap reached'
        : profile.trainingRate ? '+' + profile.trainingRate + ' ' + skill + ' XP/month at your current level'
            : '+' + Math.min(profile.xp, xpRoom) + ' ' + skill + ' XP on completion · Speed: ' + skill;
    container.append(element('p', skillDetail, 'cost'));
    if (profile.gatheringMonths && profile.months !== null) {
        container.append(element('p', 'Gathering ' + monthsText(profile.gatheringMonths)
            + (material ? ' at ' + material.rate + ' ' + resource + '/mo' : '')
            + ' · Crafting ' + monthsText(profile.months - profile.gatheringMonths), 'cost'));
    }
    const running = profile.status === 'busy';
    const action = button(assignment.id === 'travel' ? 'Travel' : profile.months === null ? 'Choose training' : 'Begin', () => {
        if (assignment.id !== 'travel' && activities[assignment.id].kind === 'training') {
            chooseTraining(assignment.id);
        }
        else
            begin(assignment);
    });
    action.setAttribute('aria-label', action.textContent + ': ' + title);
    action.disabled = !!profile.reason;
    if (profile.reason && (!running || footerControls))
        container.append(element('p', profile.reason, 'condition'));
    if (!profile.reason && profile.months !== null && profile.months > budget - state.life.age) {
        container.append(element('p', 'Finishes after this life’s time runs out.', 'condition'));
    }
    if (!footerControls || !profile.reason)
        (footerControls ?? container).append(action);
}
function actionKey({ assignment }) {
    return assignment.id === 'travel' ? 'travel-' + assignment.destination : assignment.id;
}
function renderAction(view) {
    const { assignment, title, shortTitle, lasting } = view;
    const locked = offer(state, assignment).status === 'blocked';
    if (layout === 'compact') {
        const key = actionKey(view);
        const row = button(shortTitle, () => {
            if (selection && actionKey(selection) === key) {
                closeSelection(true);
                return;
            }
            selection = view;
            renderSelection();
            get('selected-details').scrollTop = 0;
            get('selected-title').focus({ preventScroll: true });
        });
        row.className = ['action-row', lasting && 'lasting', locked && 'locked'].filter(Boolean).join(' ');
        row.setAttribute('aria-controls', footer.id);
        if (locked)
            row.setAttribute('aria-label', shortTitle + ', locked');
        if (title !== shortTitle)
            row.setAttribute('aria-description', title);
        actionButtons.set(key, row);
        visibleActions.set(key, view);
        return row;
    }
    const card = element('article', '', ['action-card', lasting && 'lasting', locked && 'locked'].filter(Boolean).join(' '));
    card.append(element('h4', title));
    appendActionDetails(card, view);
    return card;
}
function closeSelection(returnFocus = false) {
    const trigger = selection && actionButtons.get(actionKey(selection));
    if (selection)
        trainingId = null;
    selection = null;
    renderSelection();
    if (returnFocus)
        (trigger || get('scene')).focus({ preventScroll: true });
}
function renderSelection() {
    const key = selection && actionKey(selection);
    for (const [id, row] of actionButtons)
        row.setAttribute('aria-expanded', String(id === key));
    footer.hidden = !selection;
    const details = get('selected-details');
    const controls = get('selected-controls');
    details.replaceChildren();
    controls.replaceChildren();
    if (!selection)
        return;
    get('selected-title').textContent = titleOf(selection.assignment);
    appendActionDetails(details, selection, controls);
}
get('close-action').addEventListener('click', () => closeSelection(true));
footer.addEventListener('keydown', event => {
    if (event.key === 'Escape')
        closeSelection(true);
});
function addGroup(container, name, cards) {
    if (!cards.length)
        return;
    const group = element('section', '', 'action-group');
    const grid = element('div', '', 'cards');
    grid.append(...cards);
    group.append(element('h3', name), grid);
    container.append(group);
}
function renderScene() {
    const { life, world } = state;
    const finished = isFinished(state);
    const options = get('options');
    actionButtons.clear();
    visibleActions.clear();
    options.replaceChildren();
    get('scene').classList.toggle('ending', life.ended || finished);
    if (life.ended || finished) {
        closeSelection();
        get('scene-title').textContent = finished ? endingTitle : 'Life ' + life.number + ' has ended';
        get('scene-detail').textContent = finished ? endingDetail
            : 'Begin a new life in a town you know.';
        if (!finished) {
            const facts = achievementView(state).earned;
            const list = element('ul', '', 'handoff');
            for (const fact of facts.length ? facts : ['No achievements yet.'])
                list.append(element('li', fact));
            const births = element('div', '', 'birth-options');
            for (const town of world.towns) {
                births.append(button('Begin life ' + (life.number + 1) + ' in ' + places[town].name, () => {
                    if (!nextLife(state, town))
                        return;
                    runtime.stop();
                    say('You begin in ' + places[town].name + '.');
                    save();
                    render();
                    get('play-area').scrollTop = 0;
                    get('scene').focus({ preventScroll: layout === 'compact' });
                }));
            }
            options.append(list, births);
        }
        return;
    }
    get('scene-title').textContent = places[life.place].name;
    get('scene-detail').textContent = locationDescription(state);
    for (const group of actionGroups(state, showCompleted.checked)) {
        addGroup(options, group.name, group.actions.map(renderAction));
    }
    if (selection) {
        const current = visibleActions.get(actionKey(selection));
        if (!current)
            closeSelection();
        else {
            selection = current;
            renderSelection();
        }
    }
    else
        renderSelection();
}
function renderActivity(now = performance.now()) {
    const active = state.life.active;
    const activity = get('activity');
    activity.hidden = !active && layout !== 'compact';
    activity.classList.toggle('idle', !active);
    if (!active && layout === 'compact') {
        get('activity-title').textContent = 'No activity running';
        get('activity-detail').textContent = '';
    }
    if (!active)
        return;
    const { paused } = runtime;
    const ratio = runtime.progress(now);
    get('activity-title').textContent = titleOf(active);
    get('pause').textContent = paused ? 'Resume' : 'Pause';
    get('cancel').textContent = active.months === null ? 'Stop training' : 'Cancel';
    if (active.months === null) {
        if (active.id === 'travel')
            return;
        const work = activities[active.id];
        if (work.kind !== 'training')
            return;
        const xp = state.life.xp[work.skill];
        const rate = active.trainingRate ?? skillXPPerMonth;
        progress.max = xpPerLevel;
        progress.value = xp % xpPerLevel + rate * ratio;
        progress.setAttribute('aria-label', skills[work.skill] + ' progress toward next level');
        get('activity-detail').textContent = '+' + rate + ' XP/month · Level ' + (skillLevel(xp) + 1) + ' next' + (paused ? ' · Paused' : '');
    }
    else {
        const elapsed = active.elapsed + ratio;
        const gathering = elapsed < active.gatheringMonths;
        const phase = gathering ? 'Gathering' : active.gatheringMonths ? 'Crafting' : '';
        progress.max = gathering ? active.gatheringMonths : active.months - active.gatheringMonths;
        progress.value = gathering ? elapsed : elapsed - active.gatheringMonths;
        progress.setAttribute('aria-label', phase ? phase + ' progress' : 'Activity progress');
        const goal = active.id !== 'travel' && active.target ? 'Level ' + active.target + ' · ' : '';
        const remaining = goal + (phase ? phase + ' · ' : '') + monthsText(Math.ceil(active.months - active.elapsed)) + ' left total';
        const combat = encounterView(state, active);
        get('activity-detail').textContent = (combat ? 'You ' + combat.character + '/' + combat.characterMax
            + ' HP · ' + combat.opponentName + ' ' + combat.opponent + '/' + combat.opponentMax + ' HP' : remaining) + (paused ? ' · Paused' : '');
    }
}
function render() {
    renderStatus();
    renderActivity();
    renderScene();
    renderProgressViews();
}
function updateEstimate() {
    if (!trainingId)
        return;
    const { reason, months } = offer(state, { id: trainingId, target: target.valueAsNumber });
    trainingEstimate.textContent = reason || (months === null ? '' : monthsText(months) + ' to reach this level'
        + (months > budget - state.life.age ? ' · beyond this life’s time budget' : ''));
}
function configureTraining(id) {
    const action = activities[id];
    if (action.kind !== 'training')
        return;
    trainingId = id;
    const level = skillLevel(state.life.xp[action.skill]);
    target.min = String(level + 1);
    target.max = String(skillCap);
    target.value = String(level + 1);
    trainingTitle.textContent = action.title;
    trainingDetail.textContent = skills[action.skill] + ' level ' + level + '/' + skillCap + ' · +' + offer(state, { id }).trainingRate + ' XP/month';
    updateEstimate();
}
function chooseTraining(id) {
    configureTraining(id);
    trainingForm.setAttribute('method', 'dialog');
    if (trainingForm.parentElement !== trainingDialog)
        trainingDialog.append(trainingForm);
    if (trainingControls.parentElement !== trainingForm)
        trainingForm.append(trainingControls);
    trainingDialog.returnValue = '';
    trainingDialog.showModal();
}
target.addEventListener('input', updateEstimate);
trainingForm.addEventListener('submit', event => {
    if (trainingForm.parentElement === trainingDialog)
        return;
    event.preventDefault();
    if (!trainingId)
        return;
    const submitter = event.submitter;
    if (submitter?.value === 'continuous')
        begin({ id: trainingId });
    else
        begin({ id: trainingId, target: target.valueAsNumber });
});
trainingDialog.addEventListener('close', () => {
    const id = trainingId;
    trainingId = null;
    if (!id)
        return;
    if (trainingDialog.returnValue === 'target')
        begin({ id, target: target.valueAsNumber });
    if (trainingDialog.returnValue === 'continuous')
        begin({ id });
});
function pauseActivity(now) {
    runtime.pause(now);
    renderActivity(now);
}
get('pause').addEventListener('click', () => {
    if (!state.life.active)
        return;
    const now = performance.now();
    if (runtime.paused) {
        runtime.resume(now);
        renderActivity(now);
    }
    else
        pauseActivity(now);
});
get('cancel').addEventListener('click', () => {
    if (!cancel(state))
        return;
    runtime.stop();
    say('Activity stopped. Time and XP already earned are kept.');
    save();
    render();
    if (!selection && viewIndex === 0)
        get('scene').focus();
});
function openDialog(dialog) {
    settingsMenu.open = false;
    get('settings-toggle').focus({ preventScroll: true });
    dialog.returnValue = '';
    dialog.showModal();
}
get('end-life').addEventListener('click', () => {
    pauseActivity(performance.now());
    openDialog(endDialog);
});
get('reset-world').addEventListener('click', () => {
    pauseActivity(performance.now());
    openDialog(resetDialog);
});
endDialog.addEventListener('close', () => {
    if (endDialog.returnValue !== 'end' || !endLife(state))
        return;
    selectView(0);
    runtime.stop();
    say('');
    save();
    render();
    get('scene').focus();
});
resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue !== 'reset')
        return;
    selectView(0);
    closeSelection();
    state = newGame();
    runtime.stop();
    say('A new life begins in Ashbrook.');
    save();
    render();
    get('scene').focus();
});
document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.life.active)
        pauseActivity(performance.now());
});
setInterval(() => {
    if (runtime.paused || !state.life.active)
        return;
    const now = performance.now();
    const update = runtime.update(now);
    if (!update) {
        renderActivity(now);
        return;
    }
    const { result: finished } = update;
    if (finished)
        say(finished.message);
    save();
    if (finished || state.life.ended) {
        if (state.life.ended || isFinished(state))
            selectView(0);
        render();
        if (viewIndex === 0) {
            if (finished?.id === 'travel' || state.life.ended || isFinished(state))
                get('play-area').scrollTop = 0;
            if (!selection)
                get('scene').focus({ preventScroll: layout === 'compact' });
        }
    }
    else {
        renderStatus();
        renderActivity();
        renderProgressViews();
    }
}, 60);
get('inheritance-summary').textContent = inheritanceSummary;
applyLayout();
renderStatus();
renderActivity();
renderProgressViews();
