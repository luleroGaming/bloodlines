import { village } from '../../content/village.js';
import { attributes } from '../game/model.js';
import { remainingLife } from '../game/state.js';
import { productionAttributes, quote } from '../game/production.js';
import { actionIcon, attributeBadge, duration, element, fmt, timeShares, materialNames, text, } from './presentation.js';
export function renderDetails(body, state, id, mode, choices, plan) {
    const data = village.activities[id];
    const progress = plan.progress;
    const summary = element('p', '', 'action-summary');
    const details = element('details', '', 'work-breakdown');
    details.append(element('summary', 'Work breakdown'));
    const boosts = productionAttributes(village, state, id, mode);
    if (boosts.length) {
        const boost = element('span', '', 'attribute-value activity-uses');
        const icon = element('span', actionIcon(id));
        icon.setAttribute('aria-hidden', 'true');
        boost.append(icon, element('strong', 'Uses'));
        for (const attr of boosts)
            boost.append(attributeBadge(attr));
        details.append(boost);
    }
    if (plan.months != null) {
        summary.append(element('strong', '≈ ' + duration(plan.months) + ' at current rates'));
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
            summary.append(element('span', fmt(Math.min(100, (100 * progress) / plan.effort)) + '% done'));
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
        details.append(breakdown);
    const gains = attributes.filter((attr) => plan.xp?.[attr]);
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
        details.append(metrics);
    if (details.childElementCount === 1)
        return;
    body.append(details);
    return details;
}
