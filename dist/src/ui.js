import { activities, bridgeStages, budget, charterLevel, encounterHealth, exits, hallCost, lastingActivities, monthMs, places, skillCap, skills, skillXPPerMonth, standingRequired, tools, xpPerLevel } from '../content/world.js';
import { advanceMonth, bridgeOpen, cancel, endLife, hasDiscovery, importFounderSave, isCompleted, newGame, nextLife, offer, restore, skillLevel, start, timberRate, wolfAdvantage, wolfExchange } from './game.js';
const saveKey = 'bloodlines-river-crossing-v1';
const legacyKey = 'bloodlines-founder-v1';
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
const skillIds = Object.keys(skills);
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
        const saved = localStorage.getItem(saveKey);
        if (saved !== null) {
            const current = restore(JSON.parse(saved));
            if (current) {
                get('save-status').textContent = 'Saved on this device';
                return current;
            }
            get('save-status').textContent = 'Previous save could not be loaded.';
            return newGame();
        }
        const previous = localStorage.getItem(legacyKey);
        const imported = previous === null ? null : importFounderSave(JSON.parse(previous));
        if (imported) {
            get('notice').textContent = 'Earlier founder progress has been carried into this world.';
            return imported;
        }
    }
    catch {
        get('save-status').textContent = 'Previous save could not be loaded.';
    }
    return newGame();
}
let state = load();
let paused = true;
let anchor = performance.now();
let carry = 0;
let trainingId = null;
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
        localStorage.setItem(saveKey, JSON.stringify(state));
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
    if (assignment.id === 'travel')
        return 'Travel to ' + places[assignment.destination].name;
    if (assignment.id === 'bridge')
        return bridgeStages[state.world.bridge]?.name ?? activities.bridge.title;
    return activities[assignment.id].title;
}
function begin(assignment) {
    if (!start(state, assignment))
        return;
    closeSelection();
    anchor = performance.now();
    carry = 0;
    paused = false;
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
        ['Game speed', '1 mo / ' + monthMs / 1000 + ' s'],
        ['Coins', String(life.coins)],
        ['Standing', String(life.standing)],
    ];
    get('status').replaceChildren(...fields.map(([label, value]) => {
        const field = element('div');
        field.append(element('dt', label), element('dd', value));
        return field;
    }));
    get('end-life').hidden = life.ended || state.world.guild;
}
function achievements() {
    const { world, life } = state;
    const needsTimber = !hasDiscovery(state, 'timber');
    return [
        { title: 'Drive off the wolf', earned: world.wolfCleared,
            hint: (needsTimber ? 'Survey timber in the Greywood on the way. ' : '')
                + 'Follow the wolf tracks, train Arms, or make a spear before facing the wolf.' },
        ...bridgeStages.map((stage, index) => ({
            title: stage.name,
            earned: index < world.bridge,
            hint: needsTimber ? 'Survey the timber stand in the Greywood this life.'
                : skillLevel(life.xp.woodworking) < stage.level ? 'Train Woodworking to level ' + stage.level + '.'
                    : 'Go to the crossing and begin the bridge work.',
        })),
        { title: 'Reach Dunmere', earned: world.towns.includes('city'),
            hint: 'Cross the repaired bridge. Dunmere becomes a choice for your next birthplace.' },
        { title: 'Found the guild', earned: world.guild,
            hint: life.place !== 'city' ? 'Travel to Dunmere to work on the charter.'
                : life.done.includes('hall') ? 'Register the charter at the reserved hall.'
                    : skillLevel(life.xp.stewardship) < charterLevel ? 'Study guild charters to reach Stewardship ' + charterLevel + '.'
                        : life.standing < standingRequired || life.coins < hallCost
                            ? 'Earn ' + standingRequired + ' standing and ' + hallCost + ' coins through repairs or the bridge report and paid work.'
                            : 'Reserve a hall in Dunmere.' },
    ];
}
function renderProgressViews() {
    const { world, life } = state;
    const milestones = achievements();
    const rows = milestones.filter(milestone => milestone.earned)
        .map(milestone => element('li', milestone.title, 'earned'));
    if (world.discoveries.includes('ferry'))
        rows.push(element('li', 'Discover the old ferry ledger', 'earned'));
    const next = milestones.find(milestone => !milestone.earned);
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
function appendActionDetails(container, { assignment, detail, title }, footerControls) {
    const profile = offer(state, assignment);
    const completed = assignment.id !== 'travel' && isCompleted(state, assignment.id);
    const lasting = assignment.id !== 'travel' && lastingActivities.has(assignment.id);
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
    const cost = element('span', completed ? 'Completed' : duration + (profile.timber ? ' · ' + profile.timber + ' timber' : ''), 'cost');
    container.append(cost, element('p', detail));
    if (lasting)
        container.append(element('p', 'Persists across lives', 'lasting-label'));
    if (completed)
        return;
    const skill = skills[profile.skill];
    const xpRoom = skillCap * xpPerLevel - state.life.xp[profile.skill];
    const skillDetail = xpRoom === 0 ? skill + ' · Level cap reached'
        : profile.trainingRate ? '+' + profile.trainingRate + ' ' + skill + ' XP/month at your current level'
            : '+' + Math.min(profile.xp, xpRoom) + ' ' + skill + ' XP on completion · Speed: ' + skill;
    container.append(element('p', skillDetail, 'cost'));
    if (profile.gatheringMonths && profile.months !== null) {
        container.append(element('p', 'Gathering ' + monthsText(profile.gatheringMonths)
            + ' at ' + timberRate(state) + ' timber/mo'
            + ' · Crafting ' + monthsText(profile.months - profile.gatheringMonths), 'cost'));
    }
    const running = profile.reason === 'An activity is running';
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
    const { assignment, title, shortTitle } = view;
    const lasting = assignment.id !== 'travel' && lastingActivities.has(assignment.id);
    const { reason } = offer(state, assignment);
    const locked = !!reason && reason !== 'An activity is running' && reason !== 'Completed';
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
    const options = get('options');
    actionButtons.clear();
    visibleActions.clear();
    options.replaceChildren();
    get('scene').classList.toggle('ending', life.ended || world.guild);
    if (life.ended || world.guild) {
        closeSelection();
        get('scene-title').textContent = world.guild ? 'The guild is founded' : 'Life ' + life.number + ' has ended';
        get('scene-detail').textContent = world.guild ? 'Your guild has a home in Dunmere.'
            : 'Begin a new life in a town you know.';
        if (!world.guild) {
            const facts = achievements().filter(milestone => milestone.earned).map(milestone => milestone.title);
            if (world.discoveries.includes('ferry'))
                facts.push('The old ferry ledger has been discovered.');
            const list = element('ul', '', 'handoff');
            for (const fact of facts.length ? facts : ['The crossing still needs someone to take the first step.'])
                list.append(element('li', fact));
            const births = element('div', '', 'birth-options');
            for (const town of world.towns) {
                births.append(button('Begin life ' + (life.number + 1) + ' in ' + places[town].name, () => {
                    if (!nextLife(state, town))
                        return;
                    paused = true;
                    carry = 0;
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
    get('scene-detail').textContent = life.place === 'river' && (world.wolfCleared || bridgeOpen(state))
        ? (bridgeOpen(state) ? 'The repaired bridge carries the road into Dunmere.' : 'The wolf is gone. You can work on the bridge.')
        : places[life.place].description;
    const local = Object.keys(activities).filter(id => activities[id].place === life.place);
    const optional = ['mill', 'axe', 'spear', 'sharpen', 'tracks', 'ferry'];
    const visible = local.filter(id => showCompleted.checked || !isCompleted(state, id));
    const card = (id) => {
        const activity = activities[id];
        let detail = activity.detail;
        if (id === 'bridge')
            detail = 'Finish this stage so the next life can take up the work from here.';
        if (id === 'wolf' && wolfAdvantage(state))
            detail = 'You have an advantage. Clear the approach so bridge work can begin.';
        const assignment = { id };
        const shortTitle = id === 'bridge'
            ? bridgeStages[world.bridge]?.shortTitle ?? activities.bridge.shortTitle
            : activity.kind === 'training' ? skills[activity.skill] : activity.shortTitle;
        return renderAction({ assignment, detail, title: titleOf(assignment), shortTitle });
    };
    const travel = exits[life.place].map(destination => {
        const place = places[destination];
        return renderAction({ assignment: { id: 'travel', destination }, detail: place.description, title: place.name, shortTitle: place.shortTitle });
    });
    if (life.place === 'town')
        addGroup(options, 'Road to the crossing', travel);
    addGroup(options, life.place === 'city' ? 'Guild charter' : 'Main objective', visible.filter(id => !optional.includes(id) && activities[id].kind !== 'training').map(card));
    addGroup(options, life.place === 'town' ? 'Around town' : 'Explore', visible.filter(id => optional.includes(id)).map(card));
    addGroup(options, 'Training', visible.filter(id => activities[id].kind === 'training').map(card));
    if (life.place !== 'town')
        addGroup(options, 'Travel', travel);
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
    const ratio = Math.min(1, (carry + (paused ? 0 : now - anchor)) / monthMs);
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
        const phase = gathering ? 'Gathering timber' : active.gatheringMonths ? 'Crafting' : '';
        progress.max = gathering ? active.gatheringMonths : active.months - active.gatheringMonths;
        progress.value = gathering ? elapsed : elapsed - active.gatheringMonths;
        progress.setAttribute('aria-label', phase ? phase + ' progress' : 'Activity progress');
        const goal = active.id !== 'travel' && active.target ? 'Level ' + active.target + ' · ' : '';
        const remaining = goal + (phase ? phase + ' · ' : '') + monthsText(Math.ceil(active.months - active.elapsed)) + ' left total';
        const combat = active.id === 'wolf' ? wolfExchange(state, active.elapsed) : null;
        get('activity-detail').textContent = (combat ? 'You ' + combat.character + '/' + encounterHealth.character
            + ' HP · Wolf ' + combat.wolf + '/' + encounterHealth.wolf + ' HP' : remaining) + (paused ? ' · Paused' : '');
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
    if (!paused)
        carry += now - anchor;
    paused = true;
    renderActivity(now);
}
get('pause').addEventListener('click', () => {
    if (!state.life.active)
        return;
    const now = performance.now();
    if (paused) {
        anchor = now;
        paused = false;
        renderActivity(now);
    }
    else
        pauseActivity(now);
});
get('cancel').addEventListener('click', () => {
    if (!cancel(state))
        return;
    paused = true;
    carry = 0;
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
    carry = 0;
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
    carry = 0;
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
    if (paused || !state.life.active)
        return;
    const now = performance.now();
    const elapsed = now - anchor + carry;
    if (elapsed < monthMs) {
        renderActivity(now);
        return;
    }
    anchor = now;
    carry = elapsed - monthMs;
    const finished = advanceMonth(state);
    if (!state.life.active) {
        paused = true;
        carry = 0;
    }
    if (finished)
        say(finished.message);
    save();
    if (finished || state.life.ended) {
        if (state.life.ended || state.world.guild)
            selectView(0);
        render();
        if (viewIndex === 0) {
            if (finished?.id === 'travel' || state.life.ended || state.world.guild)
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
applyLayout();
renderStatus();
renderActivity();
renderProgressViews();
