import { projectTitle } from '../../content/names.js';
import { village } from '../../content/village.js';
import { finishedThisLife } from '../game/state.js';
import type { State, Combat } from '../game/model.js';
import { renderHistory } from './info.js';
import { control, duration, element, fmt, text } from './presentation.js';

export function renderOutcome(screen: HTMLElement, state: State, next: () => void) {
  screen.scrollTop = 0;
  if (state.city.finished) {
    screen.append(element('h2', 'Guild founded!'));
    text(
      screen,
      fmt(state.city.population) +
        ' people · ' +
        state.life.number +
        ' lives · ' +
        duration(state.city.time) +
        '.',
    );
  } else {
    const summary = element('section', '', 'life-summary');
    summary.append(element('h2', "You're DEAD!"));
    const finished = Array.from(finishedThisLife(state), ([id, level]) =>
      projectTitle(village.activities[id], level),
    );
    text(summary, 'Finished projects · ' + (finished.join(' · ') || 'None'));
    summary.append(control('Next life · ' + (state.life.number + 1), next));
    screen.append(summary);
  }
  renderHistory(screen, state);
}

export function renderCombat(screen: HTMLElement, c: Combat, flee: () => void) {
  const head = element('div', '', 'combat-head');
  head.append(element('h2', village.encounters[c.id].title), control('Flee', flee, true));
  screen.append(head);
  text(
    screen,
    'Hero ' + c.hero.hp + '/' + c.hero.max + ' HP · Foe ' + c.enemy.hp + '/' + c.enemy.max + ' HP',
  );
  text(
    screen,
    'Damage ' + c.hero.damage + ' · Hit ' + fmt(c.hero.accuracy * 100) + '% · Armor ' + c.hero.armor,
  );
  const log = element('ol', '', 'combat-log');
  log.setAttribute('aria-label', 'Recent turns, newest first');
  for (const line of [...c.events].reverse()) log.append(element('li', line));
  screen.append(log);
}
