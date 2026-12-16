import { village } from '../../content/village.js';
import { forecastPlan, planForecastKey } from '../game/plan-forecast.js';
import { viewActions } from '../game/planning.js';
import { actionLabel, element, text } from './presentation.js';
import { reachLabel } from './plan-view.js';
export function renderProjectPreview(body, state, id, target, prepare, selected, remember, cache) {
    const data = village.activities[id];
    const orders = state.plan ?? [];
    const projects = data.worker && !orders.length ? viewActions(village, state, 'town').filter((row) => !row.reason) : [];
    let previewProject = projects.find((row) => row.id === selected) ?? projects[0];
    if (!orders.length && !previewProject)
        return;
    const preview = element('section', '', 'project-preview');
    const comparison = element('div', '', 'comparison');
    function compare() {
        comparison.replaceChildren();
        const plan = orders.length ? orders : previewProject ? [previewProject] : [];
        if (!plan.length)
            return;
        if (state.active || state.life.recovery) {
            text(comparison, 'Compare after current work.');
            return;
        }
        if (!target.validity.valid) {
            text(comparison, 'Choose a valid target.');
            return;
        }
        const choice = prepare();
        const key = JSON.stringify([planForecastKey(state), plan, choice]);
        let result = cache.get(key);
        if (result === undefined) {
            const after = forecastPlan(village, state, plan, choice);
            result = after ? reachLabel(state, plan, after) : 'Preparation does not fit this life.';
            cache.clear();
            cache.set(key, result);
        }
        comparison.append(element('strong', data.worker ? 'With hire' : 'With training'), element('span', result));
    }
    if (!orders.length && previewProject) {
        const label = element('label', 'Build');
        const select = element('select');
        for (const row of projects) {
            const option = element('option', actionLabel(village, state, row.id));
            option.value = row.id;
            select.append(option);
        }
        select.value = previewProject.id;
        select.addEventListener('change', () => {
            remember(select.value);
            previewProject = projects[select.selectedIndex];
            compare();
        });
        label.append(select);
        preview.append(label);
    }
    target.addEventListener('input', compare);
    preview.append(comparison);
    body.append(preview);
    compare();
}
