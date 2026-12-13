import type { Activity } from '../src/game/model.js';

export function projectTitle(activity: Activity, level: number) {
  if (!activity.max || !Number.isInteger(level) || level < 1) return activity.title;
  if (level >= 40) return activity.title + ' · Lv ' + level;
  const units = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
  return activity.title + ' ' + 'X'.repeat(Math.floor(level / 10)) + units[level % 10];
}

export const materialNames = {
  gold: 'Gold',
  stamina: 'Rest',
  wood: 'Wood',
  stone: 'Stone',
  ore: 'Ore',
  metal: 'Metal',
  herb: 'Herbs',
};

export const stages = ['Village', 'Plateau', 'Valley', 'Districts', 'City'];
