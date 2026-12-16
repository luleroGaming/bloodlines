import { village } from '../../content/village.js';
import { projectTitle } from '../../content/names.js';
import { startReason } from '../game/commands.js';
import type { forecastEducation } from '../game/plan-forecast.js';
import type { ProjectOrder, State } from '../game/model.js';
import { actionLabel, control, duration, element, text } from './presentation.js';

type Forecast = NonNullable<ReturnType<typeof forecastEducation>>;
type Reach = Forecast['direct'];

export function orderTitle(state: State, order: ProjectOrder) {
  return order.repeat
    ? projectTitle(village.activities[order.id], order.repeat)
    : actionLabel(village, state, order.id);
}

export function reachLabel(state: State, orders: ProjectOrder[], reach: Reach) {
  if (reach.total !== undefined) return 'Finish ≈ ' + duration(reach.total);
  const project = orders[reach.completed];
  if (!project) return 'Plan complete';
  const title = reach.level === undefined ? orderTitle(state, project)
    : projectTitle(village.activities[project.id], reach.level + 1);
  return reach.blocked
    ? 'Blocked at ' + orderTitle(state, project)
    : Math.floor(reach.fraction * 100) + '% of ' + title + ' at expected death';
}

export function renderPlan(
  screen: HTMLElement, state: State, forecast: Forecast | undefined, training: boolean,
  actions: {
    train: () => void; add: () => void; inspect: (order: ProjectOrder) => void;
    move: (index: number, offset: -1 | 1) => void; remove: (id: string) => void;
  },
) {
  const orders = state.plan ?? [];
  if (!orders.length) {
    text(screen, 'No projects planned.');
    screen.append(control('Choose a project', actions.add));
    return;
  }
  const prep = element('section', '', 'plan-prep');
  const heading = element('div', '', 'plan-prep-head');
  const train = control('Train', actions.train, true);
  train.dataset.planFocus = 'train';
  train.disabled = !!(state.active || state.life.recovery) || !forecast?.steps.length;
  heading.append(element('h3', training ? 'Training in progress' : 'Training'), train);
  prep.append(heading);
  if (forecast) {
    const lines = element('dl', '', 'plan-forecast');
    lines.append(element('dt', state.active || state.life.recovery ? 'Before work' : 'Start now'),
      element('dd', reachLabel(state, orders, forecast.direct)));
    if (forecast.steps.length) {
      lines.append(element('dt', 'Train first'), element('dd', reachLabel(state, orders, forecast.after)));
      text(prep, 'Training ≈ ' + duration(forecast.training));
      if (forecast.direct.first != null && forecast.after.first != null && forecast.after.first - forecast.direct.first > .01)
        text(prep, 'First finish ≈ ' + duration(forecast.after.first - forecast.direct.first) + ' later.');
    } else text(prep, 'No drill improves this plan.');
    heading.after(lines);
  } else text(prep, state.active || state.life.recovery ? 'Forecast updates when work ends.' : 'Forecast unavailable.');
  screen.append(prep);

  const list = element('ol', '', 'plan-list');
  orders.forEach((order, index) => {
    const name = orderTitle(state, order);
    const row = element('li', '', 'plan-row');
    const title = control(name, () => actions.inspect(order), true);
    title.classList.add('plan-title');
    title.dataset.planFocus = order.id;
    title.title = name;
    const up = control('↑', () => actions.move(index, -1), true);
    up.disabled = index === 0;
    const down = control('↓', () => actions.move(index, 1), true);
    down.disabled = index === orders.length - 1;
    const remove = control('×', () => actions.remove(order.id), true);
    up.dataset.planFocus = order.id + '/up';
    down.dataset.planFocus = order.id + '/down';
    remove.dataset.planFocus = order.id + '/remove';
    for (const [button, label] of [[up, 'Move ' + name + ' up'], [down, 'Move ' + name + ' down'], [remove, 'Remove ' + name]] as const) {
      button.setAttribute('aria-label', label);
      button.title = label;
    }
    row.append(element('span', String(index + 1)), title, up, down, remove);
    list.append(row);
  });
  screen.append(list, control('Add project', actions.add, true));
  const reason = startReason(village, state, orders[0]);
  if (reason) text(screen, orderTitle(state, orders[0]) + ' · ' + reason);
}
