import { village } from '../../content/village.js';
import { viewActions } from '../game/eligibility.js';
import { projectComparison } from '../game/planning.js';
import type { State, Choice } from '../game/model.js';
import { actionLabel, activityIcons, duration, element, text } from './presentation.js';

export function renderProjectPreview(
  body: HTMLElement,
  state: State,
  id: string,
  target: HTMLInputElement,
  prepare: () => Choice,
  selected: string | undefined,
  selectProject: (id: string) => void,
) {
  const data = village.activities[id];
  const nextTitle = (key: string) => actionLabel(village, state, key);
  const projects =
    data.worker && !state.pinned ? viewActions(village, state, 'town').filter((row) => !row.reason) : [];
  let previewProject =
    projects.find((row) => row.id === selected) ?? projects.find((row) => row.id === 'home') ?? projects[0];
  if (!state.pinned && !previewProject) return;
  const preview = element('section', '', 'project-preview');
  const comparison = element('div', '', 'comparison');
  comparison.setAttribute('aria-live', 'polite');
  function compare() {
    comparison.replaceChildren();
    const project = state.pinned ?? previewProject?.id;
    if (!project) return;
    if (state.pinned) {
      const name = element('span', nextTitle(project));
      name.title = nextTitle(project);
      comparison.append(name);
    }
    if (!target.validity.valid) {
      comparison.append(element('span', '—'), element('strong', '—'));
      return;
    }
    const result = projectComparison(village, state, project, prepare());
    if (!result) {
      text(comparison, 'No estimate.');
      return;
    }
    const { now, preparation, after, saved } = result;
    const delta =
      Math.abs(saved) < 0.005
        ? element('strong', '±0 mo')
        : element(
            'strong',
            (saved > 0 ? '−' : '+') + duration(Math.abs(saved)),
            saved > 0 ? 'time-saved' : 'time-added',
          );
    comparison.title = 'Total with prep · change vs starting now (' + duration(now) + ')';
    const formula = element(
      'span',
      activityIcons[data.group] + ' + ' + activityIcons[village.activities[project].group],
      'formula',
    );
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
      selectProject(select.value);
      previewProject = projects[select.selectedIndex];
      compare();
    });
    label.append(select);
    preview.append(label);
  }
  target.addEventListener('input', compare);
  preview.append(comparison);
  if (state.pinned) body.prepend(preview);
  else body.append(preview);
  compare();
}
