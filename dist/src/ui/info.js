import { trainingHints } from '../../content/activities/training.js';
import { attackMs, village } from '../../content/village.js';
import { attributeProgress, capacity, lifespanBreakdown } from '../game/state.js';
import { heroFighter } from '../game/combat.js';
import { isProject } from '../game/eligibility.js';
import { projectTitle, stages } from '../../content/names.js';
import { attributes, materials } from '../game/model.js';
import { actionLabel, activityIcons, activityTitle, attributeBadge, attributeNames, combatBadge, combatStats, duration, element, fmt, materialIcons, materialNames, text, } from './presentation.js';
let masteryOpen = false;
export function renderHistory(screen, state) {
    const history = element('section', '', 'history');
    history.append(element('h3', 'This life'));
    const entries = state.life.log ?? [];
    if (!entries.length)
        text(history, 'No events yet.');
    const log = element('ol');
    for (let i = entries.length - 1; i >= 0; i--) {
        const { age, message } = entries[i];
        const row = element('li');
        row.append(element('span', 'Age ' + fmt(age / 12)), element('span', message));
        log.append(row);
    }
    history.append(log);
    const inheritance = element('section', '', 'history');
    const ended = state.life.ended;
    inheritance.append(element('h3', ended ? 'Inherited' : 'Permanent'));
    if (ended) {
        const cap = capacity(village, state);
        text(inheritance, stages[state.city.tier] +
            ' · ' +
            fmt(state.city.population) +
            ' people · ' +
            fmt(cap.housing) +
            ' housing · ' +
            fmt(cap.food) +
            ' food');
    }
    const { levels, unlocks, guildAllowed } = state.city;
    const completed = Object.entries(levels).filter(([id, n]) => n > 0 && isProject(village.activities[id]));
    const secured = new Set(Object.values(village.encounters)
        .filter((e) => e.unlock && unlocks.includes(e.unlock))
        .map((e) => e.site));
    function group(title, values) {
        if (!values.length)
            return;
        inheritance.append(element('h4', title));
        const list = element('ul');
        for (const value of values)
            list.append(element('li', value));
        inheritance.append(list);
    }
    group('Builds', completed
        .filter(([id]) => village.activities[id].progress === 'city')
        .map(([id, n]) => projectTitle(village.activities[id], n)));
    group('Places', completed
        .filter(([id]) => village.activities[id].progress === 'site')
        .map(([id]) => activityTitle(id) + (secured.has(id) ? ' · secured' : '')));
    group('Residents', unlocks.filter((id) => village.residents[id]).map((id) => village.residents[id].title));
    if (guildAllowed && !state.city.finished)
        text(inheritance, 'Guild unlocked.');
    if (ended) {
        group('Build progress', Object.entries(state.city.progress)
            .filter(([, n]) => n > 0)
            .map(([id, n]) => actionLabel(village, state, id) + ' · ' + fmt(n) + ' steps'));
        group('Incoming', Object.entries(state.city.eligible)
            .filter(([id, n]) => n > 0 && !unlocks.includes(id) && village.residents[id])
            .map(([id, n]) => village.residents[id].title + ' · ' + duration(n)));
        if (state.plan?.length)
            text(inheritance, 'Plan · ' + state.plan.map(({ id }) => actionLabel(village, state, id)).join(' → '));
    }
    const practice = Object.entries(state.city.mastery).filter(([id, n]) => village.activities[id] && n > 0);
    if (ended)
        group('Mastery', practice.map(([id, n]) => activityTitle(id) + ' · ' + duration(n)));
    else if (practice.length) {
        const details = element('details');
        details.open = masteryOpen;
        details.addEventListener('toggle', () => {
            if (details.isConnected)
                masteryOpen = details.open;
        });
        details.append(element('summary', 'Mastery'));
        for (const [id, n] of practice)
            text(details, activityTitle(id) + ' · ' + duration(n));
        inheritance.append(details);
    }
    if (!ended && !inheritance.querySelector('h4,details') && !guildAllowed)
        text(inheritance, 'None yet.');
    if (ended)
        screen.append(inheritance, history);
    else
        screen.append(history, inheritance);
}
export function renderGlossary(screen) {
    screen.append(element('h3', 'Attributes'));
    for (const attr of attributes) {
        const row = element('p', '', 'glossary-stat');
        row.append(attributeBadge(attr, true), element('strong', attr), element('span', attributeNames[attr] + ' · ' + trainingHints[attr]));
        screen.append(row);
    }
    const key = (title, items) => {
        const list = element('ul', '', 'icon-key');
        for (const item of items)
            list.append(element('li', item));
        screen.append(element('h3', title), list);
    };
    const combat = element('ul', '', 'icon-key');
    for (const stat of combatStats) {
        const item = element('li');
        item.append(combatBadge(stat, true), stat.name);
        combat.append(item);
    }
    screen.append(element('h3', 'Combat'), combat);
    const names = {
        town: 'Build',
        training: 'Train',
        work: 'Work',
        territory: 'Explore',
        craft: 'Craft',
        recruitment: 'Recruit',
    };
    key('Activities', [
        ...Object.entries(activityIcons).map(([id, icon]) => icon + ' ' + names[id]),
        '⚔️ Fight',
    ]);
    key('Resources', materials.map((id) => materialIcons[id] + ' ' + materialNames[id]));
    key('Markers', ['★ Default', '☆ Set default', '✓ Planned', '🔒 Locked']);
    text(screen, 'Uses · Stats that improve speed or output.');
    screen.append(element('h3', 'Project estimate'));
    text(screen, '🏋️ + 🔨 · Train, then build. Total includes both.');
    text(screen, '− Time saved · + Extra time');
    text(screen, 'Crew · Extra steps per month of building. Supplies still take time.');
    text(screen, 'On death · Half of unfinished builds worked on this life carries over. Unfinished exploration resets.');
    text(screen, 'XP/mo · XP per game month, including support work.');
}
export function renderHero(screen, state) {
    const scores = element('div', '', 'hero-scores');
    for (const attr of attributes) {
        const { level, max, value } = attributeProgress(state, attr);
        const stat = element('div', '', 'hero-stat');
        const xp = element('span', Math.floor(value) + '/' + max, 'hero-xp');
        xp.title = attributeNames[attr] + ' XP · ' + fmt(value) + ' / ' + fmt(max);
        xp.setAttribute('role', 'progressbar');
        xp.setAttribute('aria-label', attributeNames[attr] + ' XP');
        xp.setAttribute('aria-valuenow', String(value));
        xp.setAttribute('aria-valuemax', String(max));
        xp.style.setProperty('--earned', (100 * value) / max + '%');
        stat.append(attributeBadge(attr), element('strong', String(level)), xp);
        scores.append(stat);
    }
    screen.append(scores);
    const fighter = heroFighter(village, state);
    const stats = element('div', '', 'hero-scores combat-scores');
    const values = {
        hp: fighter.max,
        damage: fighter.damage,
        armor: fighter.armor,
        'hit-chance': fmt(fighter.accuracy * 100) + '%',
        interval: fmt((2 * attackMs) / 1000) + 's',
    };
    combatStats.forEach((stat) => {
        const cell = element('div', '', stat.key);
        cell.append(combatBadge(stat), element('strong', String(values[stat.key])));
        stats.append(cell);
    });
    screen.append(stats);
    const { base, bonuses } = lifespanBreakdown(village, state);
    const life = element('p', '', 'action-summary');
    life.append(element('span', 'Base lifespan · ' + duration(base)));
    for (const { id, months } of bonuses)
        life.append(element('span', activityTitle(id) + ' +' + fmt(months / 12) + ' yr'));
    screen.append(life);
    if (state.life.hunt)
        text(screen, 'Hunt · ' + fmt(state.life.hunt.speed) + ' kills/mo');
    if (state.life.owned.length) {
        screen.append(element('h3', 'Gear'));
        const worn = Object.values(state.life.equipped);
        const gear = element('ul', '', 'icon-key');
        for (const id of state.life.owned)
            gear.append(element('li', activityTitle(id) + (worn.includes(id) ? ' · equipped' : '')));
        screen.append(gear);
    }
}
