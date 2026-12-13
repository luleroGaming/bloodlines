import { village } from '../../content/village.js';
import { actionOptions, availableModes, viewActions, visibleActivity } from '../game/eligibility.js';
import { nextLevel, remainingLife } from '../game/state.js';
import { activityChoice, togglePin } from '../game/commands.js';
import { activityDetails, monthsToTarget, productionAttributes, projectComparison, quote } from '../game/planning.js';
import { attributes } from '../game/model.js';
import { actionLabel, actionIcon, activityIcons, attributeBadge, attributeNames, control, duration, element, fmt, iconPath, timeShares, materialNames, activityHint, text } from './presentation.js';
const recruitmentMethods = { P: 'Persuade', F: 'Pay' };
export function openAction(state, id, initial, actions) {
    const { redraw, closePanel, defaultButton } = actions;
    const nextTitle = (key) => actionLabel(village, state, key);
    const $ = (key) => document.getElementById(key);
    const body = $('action-details'), data = village.activities[id];
    let mode = initial, editing = false, selected = state.active?.id;
    function draw() {
        $('action-title').textContent = nextTitle(id);
        const projects = data.worker && !state.pinned ? viewActions(village, state, 'town').filter(row => !row.reason) : [];
        let previewProject = projects.find(row => row.id === selected) ?? projects.find(row => row.id === 'home') ?? projects[0];
        body.replaceChildren();
        const buttons = $('action-buttons');
        buttons.replaceChildren();
        const choices = availableModes(village, state, id);
        if (choices.length && !choices.includes(mode))
            mode = choices[0];
        if (data.worker && choices.length > 1) {
            const modes = element('select');
            modes.setAttribute('aria-label', 'Recruit method');
            for (const key of choices) {
                const option = element('option', key === 'F' ? recruitmentMethods.F : recruitmentMethods.P);
                option.value = key;
                modes.append(option);
            }
            modes.value = mode;
            modes.addEventListener('change', () => { mode = modes.value; draw(); });
            body.append(modes);
        }
        const plan = activityDetails(village, state, id, mode);
        const benefit = data.output && plan.yieldPerMonth
            ? fmt(plan.yieldPerMonth) + ' ' + materialNames[data.output] + '/mo' : activityHint(id);
        if (benefit)
            body.append(element('p', benefit, 'activity-hint'));
        const pin = $('pin'), pinned = state.pinned === id;
        pin.hidden = !plan.canPin;
        if (!pin.hidden) {
            pin.title = pinned ? 'Unpin' : 'Pin';
            pin.setAttribute('aria-label', pin.title);
            pin.setAttribute('aria-pressed', String(pinned));
            pin.onclick = () => {
                togglePin(village, state, id, mode);
                editing = false;
                redraw();
            };
        }
        if (plan.reason) {
            text(body, plan.reason);
            return;
        }
        const options = actionOptions(village, state, id, mode);
        const progress = plan.progress;
        const summary = element('p', '', 'action-summary');
        const boosts = productionAttributes(village, state, id, mode);
        if (boosts.length) {
            const boost = element('span', '', 'attribute-value activity-uses');
            const icon = element('span', actionIcon(id));
            icon.setAttribute('aria-hidden', 'true');
            boost.append(icon, element('strong', 'Uses'));
            for (const attr of boosts)
                boost.append(attributeBadge(attr));
            summary.append(boost);
        }
        if (plan.months != null) {
            summary.append(element('strong', '≈ ' + duration(plan.months)));
            const left = remainingLife(village, state);
            if (plan.months > left)
                summary.append(element('span', '⚠ ' + duration(plan.months - left) + ' short', 'warning'));
            if (plan.outstandingGold !== undefined) {
                const cost = plan.outstandingGold;
                summary.append(element('span', fmt(cost) + (progress ? ' gold left' : ' gold')));
            }
            if (plan.saved > 0)
                summary.append(element('span', 'Crew −' + duration(plan.saved)));
            if (plan.effort && progress > 0)
                summary.append(element('span', fmt(Math.min(100, 100 * progress / plan.effort)) + '% done'));
        }
        if (summary.childElementCount)
            body.append(summary);
        if (data.worker && mode === 'F' && !choices.includes('P'))
            text(body, 'Persuade · ' + quote(village, state, id, 'P').reason);
        const breakdown = element('ul', '', 'time-breakdown');
        breakdown.setAttribute('aria-label', 'Time split');
        for (const part of timeShares(plan.parts ?? [])) {
            const activity = village.activities[part.id], output = activity.output;
            const percent = part.percent + '%';
            const slice = element('li', actionIcon(part.id) + ' ' + percent);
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
        const gains = attributes.filter(attr => plan.xp?.[attr]);
        const metrics = element('p', '', 'action-summary xp-rates');
        if (gains.length) {
            metrics.append(element('strong', 'XP/mo'));
            for (const attr of gains) {
                const gain = element('span', '', 'attribute-value');
                gain.append(attributeBadge(attr), '+' + fmt(plan.xp[attr]));
                metrics.append(gain);
            }
        }
        if (metrics.childElementCount)
            body.append(metrics);
        const fields = document.createDocumentFragment();
        const { targets: trained, training } = options;
        let attr = trained[0];
        const target = element('input');
        target.type = 'number';
        target.step = '1';
        if (attr && (!training || options.custom)) {
            const chooseAttribute = (next) => {
                attr = next;
                target.min = String(nextLevel(state, next));
                target.value = target.min;
                if (!options.custom)
                    target.max = target.min;
            };
            chooseAttribute(attr);
            target.setAttribute('aria-label', 'Target level');
            if (trained.length > 1) {
                const picker = element('select');
                picker.setAttribute('aria-label', 'Target stat');
                for (const key of trained) {
                    const option = element('option', attributeNames[key]);
                    option.value = key;
                    picker.append(option);
                }
                picker.addEventListener('change', () => chooseAttribute(picker.value));
                fields.append(picker);
            }
            fields.append(target);
        }
        else if (options.repeat) {
            target.min = String(options.repeat.min);
            target.max = String(options.repeat.max);
            target.value = target.min;
            target.setAttribute('aria-label', 'Last level');
            fields.append(target);
        }
        if (training && plan.xp) {
            const xp = plan.xp;
            const estimate = element('li', '', 'training-estimate');
            const updateEstimate = () => {
                const goal = choice(editing).target;
                const months = goal && monthsToTarget(state, goal, xp);
                const label = editing ? 'Lv ' + target.value : '+1 level';
                estimate.textContent = months == null ? '—' : label + ' ≈ ' + duration(months);
            };
            target.addEventListener('input', updateEstimate);
            updateEstimate();
            breakdown.prepend(estimate);
        }
        if ((data.worker || training) && (state.pinned || previewProject)) {
            const preview = element('section', '', 'project-preview');
            const comparison = element('div', '', 'comparison');
            comparison.setAttribute('aria-live', 'polite');
            function compare() {
                comparison.replaceChildren();
                const project = state.pinned ?? previewProject?.id;
                if (!project)
                    return;
                if (state.pinned) {
                    const name = element('span', nextTitle(project));
                    name.title = nextTitle(project);
                    comparison.append(name);
                }
                const prep = choice(editing);
                if (editing && !target.validity.valid) {
                    comparison.append(element('span', '—'), element('strong', '—'));
                    return;
                }
                const result = projectComparison(village, state, project, prep);
                if (!result) {
                    text(comparison, 'No estimate.');
                    return;
                }
                const { now, preparation, after, saved } = result;
                const delta = Math.abs(saved) < .005 ? element('strong', '±0 mo')
                    : element('strong', (saved > 0 ? '−' : '+') + duration(Math.abs(saved)), saved > 0 ? 'time-saved' : 'time-added');
                comparison.title = 'Total with prep · change vs starting now (' + duration(now) + ')';
                const formula = element('span', activityIcons[data.group] + ' + ' + activityIcons[village.activities[project].group], 'formula');
                formula.setAttribute('role', 'img');
                formula.setAttribute('aria-label', (data.worker ? 'Recruit' : 'Train') + ' then ' + nextTitle(project));
                comparison.append(formula, element('span', duration(preparation + after)), delta);
            }
            if (!state.pinned) {
                const label = element('label', 'Build');
                const select = element('select');
                for (const row of projects) {
                    const option = element('option', nextTitle(row.id));
                    option.value = row.id;
                    select.append(option);
                }
                select.value = previewProject.id;
                select.addEventListener('change', () => {
                    selected = select.value;
                    previewProject = projects[select.selectedIndex];
                    compare();
                });
                label.append(select);
                preview.append(label);
            }
            target.addEventListener('input', compare);
            preview.append(comparison);
            if (state.pinned)
                body.prepend(preview);
            else
                body.append(preview);
            compare();
        }
        function choice(targeted) {
            return activityChoice(village, state, id, mode, attr, targeted ? target.valueAsNumber : undefined);
        }
        function begin() {
            if (editing && !target.reportValidity())
                return;
            if (actions.begin(choice(editing)))
                editing = false;
            redraw();
        }
        function actionButton(label, path, click, quiet = false) {
            const button = control('', click, quiet);
            button.title = label;
            button.setAttribute('aria-label', label);
            button.append(iconPath(path));
            buttons.append(button);
            return button;
        }
        const hasTarget = fields.contains(target);
        if (training && !editing)
            buttons.append(control('+1 level', begin));
        else
            actionButton(editing ? 'Start to target' : data.worker ? 'Recruit' : 'Start', 'M6 4v16l13-8Z', begin);
        if (data.output && !editing)
            buttons.append(defaultButton(id));
        if (editing) {
            const editor = element('div', '', 'target-editor');
            const label = element('label', options.repeat ? 'Last level' : 'Target level');
            target.id = 'activity-goal';
            label.htmlFor = target.id;
            editor.append(label, fields);
            body.prepend(editor);
        }
        if (hasTarget) {
            const toggle = actionButton('Target', 'M20 12a8 8 0 1 1-8-8M16 12a4 4 0 1 1-4-4M12 12l9-9m-4 0v4h4', () => {
                editing = !editing;
                draw();
                if (editing)
                    body.querySelector('input')?.select();
            }, true);
            toggle.setAttribute('aria-expanded', String(editing));
        }
    }
    let shownLevel = state.city.levels[id];
    draw();
    return () => {
        if (data.progress && !visibleActivity(village, state, id)) {
            closePanel();
            return;
        }
        if (shownLevel !== state.city.levels[id]) {
            shownLevel = state.city.levels[id];
            editing = false;
        }
        if (!editing)
            draw();
    };
}
