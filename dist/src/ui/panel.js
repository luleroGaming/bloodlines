import { activityChoice, actionOptions, monthsToTarget } from '../game/targets.js';
import { village } from '../../content/village.js';
import { availableModes, visibleActivity } from '../game/eligibility.js';
import { nextLevel } from '../game/state.js';
import { togglePin } from '../game/commands.js';
import { activityDetails } from '../game/planning.js';
import { pinnedTrainingPlan } from '../game/training-plan.js';
import { renderDetails } from './activity-details.js';
import { renderProjectPreview } from './project-preview.js';
import { actionLabel, attributeNames, control, duration, element, fmt, iconPath, materialNames, activityHint, text, } from './presentation.js';
const recruitmentMethods = { P: 'Persuade', F: 'Pay' };
export function openAction(state, id, initial, actions) {
    const { redraw, closePanel, defaultButton } = actions;
    const nextTitle = (key) => actionLabel(village, state, key);
    const $ = (key) => document.getElementById(key);
    const body = $('action-details'), data = village.activities[id];
    let mode = initial, editing = false, selected = state.active?.id;
    let trainingPreview = null;
    function draw() {
        $('action-title').textContent = nextTitle(id);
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
            modes.addEventListener('change', () => {
                mode = modes.value;
                draw();
            });
            body.append(modes);
        }
        const plan = activityDetails(village, state, id, mode);
        const benefit = data.output && plan.yieldPerMonth
            ? fmt(plan.yieldPerMonth) + ' ' + materialNames[data.output] + '/mo'
            : activityHint(id);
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
                trainingPreview = null;
                redraw();
            };
        }
        if (plan.reason) {
            text(body, plan.reason);
            return;
        }
        const options = actionOptions(village, state, id, mode);
        const breakdown = renderDetails(body, state, id, mode, choices, plan);
        if (pinned && !actions.isAutoTraining()) {
            const preview = element('div', '', 'training-preview');
            const renderTraining = () => {
                const training = trainingPreview;
                preview.replaceChildren();
                const previewButton = control('Plan training', () => {
                    trainingPreview = pinnedTrainingPlan(village, state);
                    renderTraining();
                }, true);
                if (training === null) {
                    preview.append(previewButton);
                    return;
                }
                if (!training) {
                    text(preview, 'No training plan improves the expected finish in this life.');
                    preview.append(previewButton);
                    return;
                }
                const drills = training.steps.map((step) => nextTitle(step.id) + ' · Lv ' + step.target.level);
                text(preview, drills.join(' → '));
                text(preview, 'Finish ≈ ' + duration(training.total) +
                    ' incl. ' + duration(training.preparation) + ' training');
                text(preview, training.direct === undefined
                    ? 'Starting now exceeds the forecast window.'
                    : 'Start now with XP gains ≈ ' + duration(training.direct) + ' · Saves ≈ ' + duration(training.direct - training.total));
                text(preview, 'Rechecks each level. You start the work.');
                preview.append(control('Train automatically', () => {
                    trainingPreview = null;
                    actions.train();
                }));
            };
            renderTraining();
            body.append(preview);
        }
        const fields = document.createDocumentFragment();
        const { targets: trained, training } = options;
        let attr = trained[0];
        const target = element('input');
        target.type = 'number';
        target.step = '1';
        target.required = editing;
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
        if (data.worker || training) {
            renderProjectPreview(body, state, id, target, () => choice(editing), selected, (value) => {
                selected = value;
            });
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
