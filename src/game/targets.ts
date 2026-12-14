import { practiceMonths } from '../../content/progression.js';
import { attributes } from './model.js';
import type { Attribute, Choice, Definition, Mode, State } from './model.js';
import { attributeLevel, context, levels, mastery, nextLevel, threshold } from './state.js';

// Both the UI and command validation use these limits. Only primary XP
// qualifies as a target; incidental XP from support work does not.
export function actionOptions(def: Definition, state: State, id: string, mode: Mode) {
  const activity = def.activities[id];
  const practice = mastery(state, id);
  const primary = activity.modes[mode]!(context(def, state));
  const training = activity.group === 'training';
  const custom = state.devUnlockQol || practice >= practiceMonths.customTarget;
  const targets =
    !activity.effort && (training || state.devUnlockQol || practice >= practiceMonths.nextLevel)
      ? attributes.filter((attr) => !!primary.xp?.[attr])
      : [];
  const repeat =
    custom && activity.max ? { min: levels(state, id) + 1, max: activity.max(state.city.tier) } : undefined;
  return { targets, custom, repeat, training };
}

export function activityChoice(
  def: Definition,
  state: State,
  id: string,
  mode: Mode,
  attribute?: Attribute,
  goal?: number,
): Choice {
  const { targets, training, repeat } = actionOptions(def, state, id, mode);
  if (attribute && targets.includes(attribute) && (training || goal !== undefined)) {
    return { id, mode, target: { attribute, level: goal ?? nextLevel(state, attribute) } };
  }
  return repeat && goal !== undefined ? { id, mode, repeat: goal } : { id, mode };
}

export function validGoal(def: Definition, state: State, choice: Choice) {
  const { target, repeat } = choice;
  if (target === undefined && repeat === undefined) return true;
  const options = actionOptions(def, state, choice.id, choice.mode);
  if (target !== undefined) {
    if (!target || repeat !== undefined) return false;
    const { attribute, level } = target;
    if (!options.targets.includes(attribute) || !Number.isSafeInteger(level)) return false;
    const next = nextLevel(state, attribute);
    return level >= next && (options.custom || level === next);
  }
  return (
    repeat !== undefined &&
    !!options.repeat &&
    Number.isSafeInteger(repeat) &&
    repeat >= options.repeat.min &&
    repeat <= options.repeat.max
  );
}

export function monthsToTarget(
  state: State,
  target: NonNullable<Choice['target']>,
  xp: Partial<Record<Attribute, number>>,
) {
  const { attribute, level } = target,
    rate = xp[attribute];
  if (!rate || !Number.isSafeInteger(level) || level <= attributeLevel(state.life.xp[attribute])) return;
  return (threshold(level) - state.life.xp[attribute]) / rate;
}
