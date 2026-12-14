import { village as game } from '../../../content/village.js';
import { attributeLevel, capacity, remainingLife } from '../../../src/game/state.js';
import { activityDetails, viewActions } from '../../../src/game/planning.js';
import { monthsToTarget } from '../../../src/game/targets.js';
import { availableModes, isPinnable } from '../../../src/game/eligibility.js';
import { renderDetails } from '../../../src/ui/activity-details.js';
import { renderHero } from '../../../src/ui/info.js';
import {
  actionLabel,
  activityHint,
  actionIcon,
  addButtonIcon,
  attributeBadge,
  control,
  duration,
  element as el,
  fmt,
  iconPath,
} from '../../../src/ui/presentation.js';
import { projectQueue, advantage } from './forecast.js';
import { villageMap } from './map.js';
import { speed } from './session.js';

const symbols = {
  play: 'M6 4v16l13-8Z',
  stop: 'M5 5h14v14H5Z',
  pause: 'M6 4h4v16H6z M14 4h4v16h-4z',
  close: 'M6 6l12 12M6 18L18 6',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  loop: 'M20 8l-3-3H7a4 4 0 0 0-4 4v3M16 1l4 4-4 4M4 16l3 3h10a4 4 0 0 0 4-4v-3M8 23l-4-4 4-4',
  queue: 'M8 6h13M8 12h13M8 18h13 M3 6h.1 M3 12h.1 M3 18h.1',
  back: 'M9 5l-6 6 6 6 M3 11h11a6 6 0 0 1 6 6',
};

const box = (style, ...children) => {
  const b = el('div', '', style);
  b.append(...children);
  return b;
};

export function mount(phone, session, menu) {
  const m = session;
  let lastMonth;
  const title = (id) => actionLabel(game, m.state, id);
  let age, left, progress, status;
  function button(label, act, style = 'quiet', symbol) {
    const b = control(symbol ? '' : label, () => {
      act();
      render();
    });
    b.className = style;
    if (symbol) {
      b.append(iconPath(symbols[symbol]));
      b.title = label;
      b.setAttribute('aria-label', label);
      b.classList.add('glyph', symbol);
    }
    return b;
  }
  function close() {
    m.inspect = null;
    m.prior = null;
  }
  function tab(name) {
    close();
    m.tab = name;
    if (name === 'Plan') m.adding = false;
  }
  function header() {
    const picker = control(m.layout + ' ▾', menu);
    picker.className = 'picker';
    picker.setAttribute('aria-label', 'Switch layout or scene');
    age = el('strong');
    left = el('strong');
    return box(
      'banner',
      box(
        'brand',
        el('h2', 'Bloodlines'),
        el('span', 'Life ' + m.state.life.number + ' · ' + speed + ' mo/s'),
      ),
      box('age', 'Age', age),
      box('age', 'Est. left', left),
      picker,
    );
  }
  function stat(attribute) {
    const value = attributeLevel(m.state.life.xp[attribute]);
    const cell = el('span', '', 'level');
    cell.append(attributeBadge(attribute), String(value));
    cell.setAttribute('aria-label', attribute + ' ' + value);
    return cell;
  }
  function percent(outcome) {
    return Math.min(99, Math.round(100 * outcome.fraction)) + '%';
  }
  function edge(outcome) {
    return outcome.months !== undefined ? 'Done' : '#' + (outcome.index + 1) + ' ' + percent(outcome);
  }
  function forecastLine(before, after) {
    const gain = advantage(before, after);
    if (gain === undefined)
      return el('span', after.unavailable ? 'No time for prep' : 'Queue blocked', 'warning');
    const full = before.months !== undefined && after.months !== undefined;
    const same = !full && before.id === after.id;
    const label = full
      ? 'Queue · ' + duration(after.months)
      : same
        ? 'Life end · ' + title(before.id)
        : 'Life end';
    const line = box('comparison project-preview', el('span', label));
    const delta = Math.abs(gain) < 0.005 ? '±0 mo' : (gain > 0 ? '−' : '+') + duration(Math.abs(gain));
    if (!full) line.append(el('span', (same ? percent(before) : edge(before)) + ' →'));
    const result = el(
      'strong',
      full ? delta : same ? percent(after) : edge(after),
      gain > 0 ? 'time-saved' : gain < 0 ? 'time-added' : '',
    );
    line.append(result);
    if (!full)
      line.title = [before, after]
        .map((r) => (r.id ? title(r.id) + ' · ' + edge(r) : 'Queue done'))
        .join(' → ');
    return line;
  }
  function paired(train) {
    const group = box('train-pair', train, loopButton());
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Queue training');
    return group;
  }
  function loopButton() {
    const loop = button(
      'Loop training',
      () => {
        m.loop = !m.loop;
      },
      'quiet',
      'loop',
    );
    loop.setAttribute('aria-pressed', String(m.loop));
    loop.disabled = !m.drill;
    return loop;
  }
  function controls() {
    const row = box('controls');
    if (m.running) {
      const toggle = button(
        m.paused ? 'Resume' : 'Pause',
        () => {
          m.paused = !m.paused;
        },
        'primary',
        m.paused ? 'play' : 'pause',
      );
      row.append(
        m.guided ? paired(toggle) : toggle,
        button('Stop', () => m.stop(), 'quiet', 'stop'),
      );
    } else if (m.goal) {
      const train = button('Train', () => m.train(), 'train quiet');
      train.disabled = !m.drill;
      train.setAttribute('aria-label', 'Train');
      if (m.drill) {
        train.title = title(m.drill.choice.id) + ' +1 for queue';
        train.append(stat(m.drill.choice.target.attribute));
      }

      const start = button('Start ' + title(m.goal), () => m.play(m.work), 'primary', 'play');
      start.disabled = !m.work;
      row.append(paired(train), start);
    }
    return row;
  }
  function strip() {
    const col = button(
      m.goal ? title(m.goal) : 'Choose a goal',
      () => {
        if (m.goal) {
          if (m.inspect === m.goal) {
            close();
            return;
          }
          m.prior = null;
          m.inspect = m.goal;
          if (m.tab === 'Plan') m.tab = tabFor(m.goal);
        } else tab('Village');
      },
      'summary quiet',
    );
    const label = m.goal ? title(m.goal) : m.running ? title(m.state.active.id) : 'Choose a goal';
    col.replaceChildren(el('strong', label));
    status = el('span');
    col.append(status);
    if (m.running) {
      progress = el('progress');
      progress.setAttribute('aria-label', 'Activity progress');
      col.append(progress);
    } else {
      status.textContent = m.work
        ? '≈ ' + duration(m.work.months)
        : m.goal
          ? 'Locked'
          : m.layout === 'B'
            ? 'Tap a project'
            : 'Inspect a project';
    }
    const expanded = m.layout === 'B' && m.goal && m.goal === m.inspect && !m.running;
    const bar = expanded ? box('work-bar expanded', controls()) : box('work-bar', col, controls());
    if (m.layout !== 'C') {
      const inQueue = m.tab === 'Plan';
      const queue = button(
        inQueue ? 'Close queue' : 'Queue',
        () => tab(inQueue ? 'Village' : 'Plan'),
        'quiet',
        inQueue ? 'back' : 'queue',
      );
      if (!inQueue && m.next.length) queue.append(el('span', String(m.next.length), 'count'));
      bar.append(queue);
    }
    return bar;
  }
  function update() {
    age.textContent = fmt(m.state.life.age / 12) + ' yr';
    left.textContent = duration(Math.max(0, remainingLife(game, m.state)));
    if (!m.running || !progress) return;
    const { months, bar } = m.progress;
    const seconds = Math.ceil(months / speed);
    const target = m.state.active.target;
    const task = target
      ? target.attribute + ' → ' + target.level
      : m.goal === m.state.active.id
        ? 'Working'
        : title(m.state.active.id);
    status.textContent =
      task + ' · ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    if (bar) {
      progress.max = bar.max;
      progress.value = bar.value;
    }
    if (m.inspect && lastMonth !== m.state.city.month) {
      // Preserve pressed controls while the quote changes underneath them.
      const sheet = phone.querySelector('.sheet');
      const updated = details(m.inspect);
      sheet.replaceChildren(sheet.firstElementChild, ...Array.from(updated.children).slice(1));
    }
    lastMonth = m.state.city.month;
  }
  function tabs() {
    const row = el('nav', '', 'phone-tabs');
    for (const name of ['Village', 'Actions', 'Explore', 'Info', ...(m.layout === 'C' ? ['Plan'] : [])]) {
      const b = button(name, () => tab(name), 'quiet');
      if (name === 'Plan' && m.plan.length) b.append(el('span', String(m.plan.length), 'count'));
      b.setAttribute('aria-current', String(m.tab === name));
      row.append(b);
    }
    return row;
  }
  function tabFor(id) {
    const group = game.activities[id].group;
    return group === 'territory'
      ? 'Explore'
      : group === 'craft' || group === 'training'
        ? 'Actions'
        : 'Village';
  }
  function list(group) {
    const grid = box('village-actions');
    for (const { id, reason } of viewActions(game, m.state, group)) {
      const active = id === m.goal;
      const b = button(
        title(id),
        () => m.choose(id, !reason && isPinnable(game.activities[id])),
        'action-' + group,
      );
      b.dataset.id = id;
      addButtonIcon(b, actionIcon(id), reason ? 'Locked' : undefined);
      if (group === 'training')
        b.querySelector('.activity-label').append(stat(m.drillChoice(id).target.attribute));
      if (reason) b.classList.add('locked');
      if (active) b.classList.add('chosen');
      if (id === m.inspect) b.classList.add('selected');
      const index = m.next.indexOf(id);
      if (index >= 0) b.append(el('span', '#' + (index + 2), 'position'));
      if (m.drill?.choice.id === id) {
        b.classList.add('recommended-training');
        b.append(el('span', '↗', 'activity-marker training-marker'));
      }
      grid.append(b);
    }
    return grid;
  }
  function queue() {
    const main = box('plan');
    if (!m.goal) {
      main.append(
        el('h2', 'No goal yet'),
        button('Choose a project', () => tab('Village'), 'primary'),
      );
      return main;
    }
    if (m.layout === 'C' && !m.running) {
      const open = button(
        title(m.goal),
        () => {
          m.tab = tabFor(m.goal);
          m.inspect = m.goal;
        },
        'quiet plan-title',
      );
      const row = box(
        'plan-top',
        open,
        button('Remove goal', () => m.remove(m.goal), 'quiet', 'close'),
      );
      const goal = box('plan-card', row, el('p', activityHint(m.goal)));
      const cost = box('cost', el('strong', m.work ? '≈ ' + duration(m.work.months) : 'Locked'));
      goal.append(cost);
      goal.append(controls());
      main.append(goal);
    }
    if (!m.running && m.drill) {
      const lesson = el('b', '+1 ', 'level');
      lesson.append(attributeBadge(m.drill.choice.target.attribute));
      main.append(box('queue-forecast', lesson, forecastLine(m.baseline, m.drill.after)));
    } else if (!m.running && m.baseline?.id)
      main.append(el('p', 'Life end · ' + edge(m.baseline) + ' · ' + title(m.baseline.id), 'reach'));
    main.append(el('h3', 'Up next · ' + m.next.length));
    m.next.forEach((id, i) => {
      const name = button(
        title(id),
        () => {
          m.tab = tabFor(id);
          m.inspect = id;
        },
        'quiet name',
      );
      const up = button('Move ' + title(id) + ' up', () => m.move(i + 1, -1), 'quiet', 'up');
      up.disabled = !i && m.running;
      const down = button('Move ' + title(id) + ' down', () => m.move(i + 1, 1), 'quiet', 'down');
      down.disabled = i === m.next.length - 1;
      main.append(
        box(
          'queue-row',
          el('b', '#' + (i + 2)),
          name,
          up,
          down,
          button('Remove ' + title(id), () => m.remove(id), 'quiet', 'close'),
        ),
      );
    });
    main.append(
      button(
        '+ Add project',
        () => {
          tab('Village');
          m.adding = true;
        },
        'quiet add',
      ),
    );
    return main;
  }
  function content() {
    const listArea = box('scene list-area');
    if (m.tab === 'Plan') listArea.append(queue());
    if (m.adding && m.tab !== 'Info')
      listArea.append(
        box(
          'adding',
          el('strong', 'Choose for queue'),
          button('Cancel', () => tab('Plan'), 'quiet'),
        ),
      );
    if (m.tab === 'Village') {
      const cap = capacity(game, m.state);
      const stats = box('population');
      for (const [key, value] of [
        ['People', m.state.city.population + '/' + cap.total],
        ['Housing', cap.housing],
        ['Food', cap.food],
      ]) {
        const stat = el('span', key + ' ');
        stat.append(el('strong', String(value)));
        stats.append(stat);
      }
      listArea.append(stats, list('town'));
    }
    if (m.tab === 'Actions') listArea.append(list('training'), list('recruitment'), list('craft'));
    if (m.tab === 'Explore') listArea.append(villageMap(m, button, () => tab('Village')));
    if (m.tab === 'Info') renderHero(listArea, m.state);
    return listArea;
  }
  function actions(id, plan) {
    const data = game.activities[id];
    const bar = box('choices');
    if (plan.reason) return bar;
    if (data.group === 'training' || data.worker) {
      const start = button(
        data.worker ? 'Hire' : '+1 level',
        () => m.play(data.worker ? { id, mode: m.mode(id) } : m.drillChoice(id)),
        'primary',
      );
      start.disabled = m.running;
      bar.append(start);
      if (data.worker && availableModes(game, m.state, id).length > 1) {
        const alt = m.mode(id) === 'F' ? 'P' : 'F';
        const other = button(
          (alt === 'P' ? 'Pay' : 'Persuade') + ' ⇄',
          () => {
            m.method = alt;
          },
          'quiet',
        );
        other.title = 'Switch to ' + (alt === 'P' ? 'persuasion' : 'payment');
        other.disabled = m.running;
        bar.prepend(other);
      }
    } else if (id === m.goal) {
      if (m.prior?.length) {
        bar.append(button('Undo selection', () => m.undo(false), 'quiet', 'back'));
        if (!m.prior.includes(id)) bar.append(button('Queue instead', () => m.undo(true), 'quiet alt'));
      } else if (m.layout === 'C') bar.append(button('View plan', () => tab('Plan'), 'primary'));
      else if (!m.running)
        bar.append(
          button(
            'Clear goal',
            () => {
              m.remove(id);
              close();
            },
            'quiet',
          ),
        );
    } else if (m.next.includes(id)) {
      bar.append(button('In queue', () => tab('Plan'), 'quiet'));
    } else if (m.adding) {
      bar.append(
        button(
          '+ Queue',
          () => {
            m.enqueue(id);
            tab('Plan');
          },
          'primary',
        ),
      );
    } else if (m.layout === 'C') {
      bar.append(
        button(
          '+ Plan',
          () => {
            m.enqueue(id);
            tab('Plan');
          },
          'primary',
        ),
      );
    } else {
      if (!m.running)
        bar.append(button(m.goal ? 'Set goal' : 'Choose', () => m.setPlan([id, ...m.next]), 'primary'));
      if (m.goal) bar.append(button('+ Queue', () => m.enqueue(id), 'quiet'));
    }
    return bar;
  }
  function details(id) {
    const mode = m.mode(id),
      plan = activityDetails(game, m.state, id, mode);
    if (id === m.goal && !m.running && m.work?.months != null) plan.months = m.work.months;
    const header = box(
      'sheet-title',
      el('h2', title(id)),
      actions(id, plan),
      button('Close details', close, 'quiet', 'close'),
    );
    if (game.activities[id].group === 'training')
      header.querySelector('h2').append(stat(m.drillChoice(id).target.attribute));
    const sheet = box('sheet', header, el('p', activityHint(id)));
    if (plan.reason) {
      sheet.append(el('p', plan.reason, 'warning'));
      return sheet;
    }
    const data = game.activities[id];
    if (m.goal && !m.running && (data.group === 'training' || data.worker)) {
      const choice = data.worker ? { id, mode } : m.drillChoice(id);
      const after = projectQueue(m.state, m.plan, choice);
      sheet.append(forecastLine(m.baseline, after));
    }
    const split = renderDetails(sheet, m.state, id, mode, availableModes(game, m.state, id), plan);
    if (data.group === 'training' && plan.xp) {
      const months = monthsToTarget(m.state, m.drillChoice(id).target, plan.xp);
      if (months) split.prepend(el('li', '+1 ≈ ' + duration(months), 'training-estimate'));
    }
    return sheet;
  }
  function render() {
    const old = phone.querySelector('.list-area');
    const scroll = phone.dataset.tab === m.tab ? (old?.scrollTop ?? 0) : 0;
    phone.dataset.tab = m.tab;
    phone.dataset.layout = m.layout;
    progress = null;
    lastMonth = m.state.city.month;
    const showBar = m.layout !== 'C' || m.running;
    const area = content();
    const center = box('middle', tabs(), area);
    const pane = box('pane', header());
    if (showBar && m.layout !== 'B') pane.append(strip());
    pane.append(center);
    if (m.inspect) pane.append(details(m.inspect));
    if (m.layout === 'B') pane.append(strip());
    phone.replaceChildren(pane);
    area.scrollTop = scroll;
    const chosen = area.querySelector('.selected');
    if (chosen) {
      const rect = chosen.getBoundingClientRect(),
        bounds = area.getBoundingClientRect();
      if (rect.top < bounds.top) area.scrollTop += rect.top - bounds.top - 4;
      if (rect.bottom > bounds.bottom) area.scrollTop += rect.bottom - bounds.bottom + 4;
    }
    update();
  }
  render();
  return { render, update };
}
