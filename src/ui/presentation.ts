import { projectTitle } from '../../content/names.js';
import type { Definition, State } from '../game/model.js';
import { nextProjectLevel } from '../game/state.js';
import { village } from '../../content/village.js';
import type { Attribute } from '../game/model.js';

export { materialNames } from '../../content/names.js';
export const materialIcons = {
  gold: '🪙',
  stamina: '🛏️',
  wood: '🪵',
  stone: '🪨',
  ore: '⛏️',
  metal: '🔩',
  herb: '🌿',
};
export const activityIcons = {
  town: '🔨',
  training: '🏋️',
  work: '⚙️',
  territory: '🧭',
  craft: '🛠️',
  recruitment: '🤝',
};
export const attributeNames = {
  STR: 'Strength',
  DEX: 'Dexterity',
  END: 'Endurance',
  INT: 'Intelligence',
  CHA: 'Charisma',
};
const badgePaths = {
  STR: 'M3 19V9l3-6h5l2 4-5 1v6c3-5 9-6 12-2 2 3 1 7-3 8-5 2-10 1-14-1Z M8 14l-1 2',
  DEX: 'M3 21 16 8M6 18v-6l8-8a4.25 4.25 0 0 1 6 6l-3 3h-4l2 2-3 3Z',
  END: 'M12 21 4 13C-2 6 7 0 12 7c5-7 14-1 8 6Z',
  INT: 'M12 6Q7 3 2 4v14q5-1 10 2 5-3 10-2V4q-5-1-10 2v14',
  CHA: 'M7 18 3 21V7q0-3 3-3h12q3 0 3 3v8q0 3-3 3Z M12 7q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4Z',
};
export const stages = ['Village', 'Plateau', 'Valley', 'Districts', 'City'];
const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const fmt = (n: number) => formatter.format(n);
export function duration(months: number) {
  if (months <= 12) return fmt(months) + ' mo';
  return fmt(months / 12) + ' yr';
}
export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
export function attributeBadge(attr: Attribute, withLabel = false) {
  return iconBadge('attribute-badge', attributeNames[attr], badgePaths[attr], withLabel);
}

export const combatStats = [
  { key: 'hp', name: 'Max HP', path: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z' },
  { key: 'damage', name: 'Damage', path: 'M14 2 4 14h7l-1 8 10-13h-7Z' },
  { key: 'armor', name: 'Armor', path: 'M12 2 21 6v5q0 7-9 11-9-4-9-11V6Z' },
  {
    key: 'hit-chance',
    name: 'Hit chance',
    path: 'M12 4a8 8 0 1 0 .01 0 M12 1v6m0 10v6M1 12h6m10 0h6M11 12h2',
  },
  { key: 'interval', name: 'Time per attack', path: 'M12 6a8 8 0 1 0 .01 0M9 2h6m-3 0v4m0 4v4l3 2M18 7l2-2' },
] as const;
export function combatBadge(stat: (typeof combatStats)[number], withLabel = false) {
  return iconBadge('combat-badge', stat.name, stat.path, withLabel);
}

function iconBadge(style: string, name: string, path: string, withLabel: boolean) {
  const badge = element('span', '', style);
  badge.title = name;
  if (withLabel) badge.setAttribute('aria-hidden', 'true');
  else {
    badge.setAttribute('role', 'img');
    badge.setAttribute('aria-label', name);
  }
  badge.append(iconPath(path));
  return badge;
}
export function control(title: string, click: () => void, quiet = false) {
  const button = element('button', title, quiet ? 'quiet' : '');
  button.type = 'button';
  button.addEventListener('click', click);
  return button;
}
export function text(container: HTMLElement, value: string) {
  container.append(element('p', value));
}
export function timeShares(parts: { id: string; weight: number }[]) {
  const rows = parts.map(({ id, weight }) => ({ id, weight, percent: Math.floor(100 * weight) }));
  const left = 100 - rows.reduce((sum, row) => sum + row.percent, 0);
  const fraction = (row: (typeof rows)[number]) => row.weight * 100 - row.percent;
  rows.sort((a, b) => fraction(b) - fraction(a));
  for (const row of rows.slice(0, left)) row.percent++;
  return rows.sort((a, b) => b.weight - a.weight);
}
export const activityTitle = (id: string) => village.activities[id].title;
export function actionIcon(id: string) {
  const { output, group } = village.activities[id];
  return output ? materialIcons[output] : activityIcons[group];
}
export function addButtonIcon(button: HTMLButtonElement, icon: string, status?: 'Pinned' | 'Locked') {
  const label = element('span', button.textContent ?? '', 'activity-label');
  const symbol = element('span', icon, 'activity-icon');
  symbol.setAttribute('aria-hidden', 'true');
  button.replaceChildren(symbol, label);
  button.classList.add('icon-action');
  if (status) {
    const marker = element('span', status === 'Pinned' ? '📌' : '🔒', 'activity-marker');
    marker.setAttribute('aria-hidden', 'true');
    button.setAttribute('aria-description', status);
    button.append(marker);
  }
}

export function iconPath(d: string) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

export function actionLabel(def: Definition, state: State, id: string) {
  const a = def.activities[id];
  if (!a.max) return a.title;
  return projectTitle(a, nextProjectLevel(def, state, id));
}

export function activityHint(id: string) {
  const a = village.activities[id];
  if (a.benefit) return a.benefit;
  if (a.opensTier) return 'Unlock ' + stages[a.opensTier];
  if (a.capacity) return '+' + fmt(a.capacity.amount) + ' ' + a.capacity.kind;
  if (a.worker) return 'Faster builds this life';
  const gear = village.activities[a.grantsItem ?? id].equipment;
  if (gear) {
    const effect = typeof gear.effect === 'string' ? gear.effect : gear.effect.join(' and ');
    return gear.slot === 'tool'
      ? effect[0].toUpperCase() + effect.slice(1) + ' +' + fmt((gear.amount - 1) * 100) + '% equipped'
      : '+' + gear.amount + ' ' + effect + ' equipped';
  }
  return '';
}
