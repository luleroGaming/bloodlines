import { stages } from '../../content/names.js';
import { village } from '../../content/village.js';
import { capacity, context } from '../game/state.js';
import { canEquip } from '../game/commands.js';
import { encounterStatus } from '../game/combat.js';
import { viewActions } from '../game/planning.js';
import { pinnedTrainingPlan } from '../game/training-plan.js';
import { materials } from '../game/model.js';
import { actionLabel, actionIcon, activityTitle, addButtonIcon, control, duration, element, fmt, materialNames, text, } from './presentation.js';
export function supportButton(state, id, change) {
    const output = village.activities[id].output;
    const selected = state.support[output] === id;
    const action = (selected ? 'Default ' : 'Set default ') + materialNames[output].toLowerCase();
    const label = action + ' · ' + activityTitle(id);
    const button = control(selected ? '★' : '☆', () => {
        if (!selected)
            change();
    }, true);
    button.classList.add('default-star');
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(selected));
    return button;
}
export function renderActivities(screen, state, tab, actions) {
    const recommendation = tab === 'actions' && !actions.autoTraining
        ? pinnedTrainingPlan(village, state)
        : undefined;
    function actionList(title, group) {
        const rows = viewActions(village, state, group);
        if (!rows.length)
            return;
        const list = element('div', '', 'village-actions');
        for (const row of rows) {
            const button = control(actionLabel(village, state, row.id), () => {
                actions.inspect(row.id, row.mode);
                button.scrollIntoView({ block: 'nearest' });
            });
            addButtonIcon(button, actionIcon(row.id), state.pinned === row.id ? 'Pinned' : row.reason ? 'Locked' : undefined);
            button.classList.add('action-' + group);
            if (row.id === recommendation?.choice.id || (actions.autoTraining && row.id === state.active?.id)) {
                const marker = element('span', '↗', 'activity-marker training-marker');
                marker.setAttribute('aria-hidden', 'true');
                button.append(marker);
                button.classList.add('recommended-training');
                const saving = recommendation?.direct === undefined
                    ? ''
                    : ' · saves about ' + duration(recommendation.direct - recommendation.total);
                const goal = actionLabel(village, state, state.pinned);
                const description = actions.autoTraining ? 'Training for ' + goal : 'Best next drill for ' + goal + saving;
                button.title = description;
                button.setAttribute('aria-description', description);
            }
            if (row.reason)
                button.classList.add('locked');
            if (group === 'work' && !row.reason) {
                const pair = element('div', '', 'work-choice');
                pair.append(button, actions.defaultButton(row.id));
                list.append(pair);
            }
            else
                list.append(button);
        }
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', title);
        screen.append(list);
    }
    if (tab === 'village') {
        if (state.city.tier > 0)
            screen.append(element('h3', stages[state.city.tier]));
        const cap = capacity(village, state);
        const stats = element('p', '', 'town-stats');
        for (const [label, value] of [
            ['People', state.city.population],
            ['Housing', cap.housing],
            ['Food', cap.food],
        ]) {
            const stat = element('span', label + ' ');
            stat.append(element('strong', label === 'People' ? value + '/' + cap.total : String(value)));
            stats.append(stat);
        }
        screen.append(stats);
        actionList('Build', 'town');
        if (state.life.workers.length) {
            const crew = element('p');
            crew.append(element('strong', 'Crew · '), state.life.workers.map((id) => village.workers[id].title).join(' · '));
            screen.append(crew);
        }
        actionList('Recruit', 'recruitment');
    }
    else if (tab === 'explore') {
        actionList('Places', 'territory');
        const c = context(village, state);
        const list = element('div', '', 'village-actions');
        for (const [id, battle] of Object.entries(village.encounters)) {
            const status = encounterStatus(village, state, id);
            if (!status)
                continue;
            const { cooldown } = status;
            const title = battle.title + (cooldown > 0 ? ' · ' + duration(cooldown) : battle.lethal ? ' · lethal' : '');
            const button = control(title, () => actions.encounter(id));
            addButtonIcon(button, '⚔️');
            button.classList.add('combat-action');
            button.disabled = !status.available;
            list.append(button);
        }
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', 'Fights');
        text(screen, 'Spar · no death, no XP. Can get hurt.');
        screen.append(list);
        const access = materials.flatMap((id) => c.quality(id) > 0 ? [materialNames[id] + ' ' + fmt(c.quality(id))] : []);
        text(screen, 'Resources · ' + access.join(' · '));
    }
    else {
        if (state.pinned) {
            const goal = actionLabel(village, state, state.pinned);
            const run = control('▶', actions.train);
            run.title = 'Train for ' + goal;
            run.setAttribute('aria-label', run.title);
            run.disabled = !recommendation || actions.autoTraining;
            const loop = control('↻', actions.toggleTrainingLoop, true);
            loop.title = 'Loop training';
            loop.setAttribute('aria-label', loop.title);
            loop.setAttribute('aria-pressed', String(actions.trainingLoop));
            const controls = element('div', '', 'training-recommendation');
            const status = actions.autoTraining ? 'Training for ' + goal
                : recommendation ? 'Train for ' + goal : 'No faster finish through training';
            controls.append(element('span', status), run, loop);
            screen.append(controls);
        }
        actionList('Train', 'training');
        actionList('Work and rest', 'work');
        actionList('Get gear', 'craft');
        const gear = element('div', '', 'village-actions');
        for (const id of state.life.owned) {
            const item = village.activities[id];
            if (!item.equipment)
                continue;
            const equipped = state.life.equipped[item.equipment.slot] === id;
            const button = control((equipped ? 'Remove ' : 'Equip ') + item.title, () => actions.equip(id), true);
            button.disabled = !canEquip(village, state, id);
            gear.append(button);
        }
        if (gear.childElementCount)
            screen.append(gear);
    }
}
