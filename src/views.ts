import {activities, milestones, places, skills, world} from '../content/world.js';
import type {ActivityId} from '../content/world.js';
import {game} from './playtest.js';
import type {Active, Assignment, GameState} from './playtest.js';

const {encounterRounds, isCompleted, isLasting, meets, routesFrom, stageFor} = game;

export function actionView(state:GameState, assignment:Assignment) {
  if (assignment.id === 'travel') {
    const place = places[assignment.destination];
    return {assignment,title:place.name,shortTitle:place.shortTitle,detail:place.description,completed:false,lasting:false};
  }
  const work = activities[assignment.id];
  const stage = work.kind === 'project' ? stageFor(state,work) : undefined;
  const detail = work.kind === 'encounter' && encounterRounds(state,work.encounter,work.skill,0).advantage
    ? work.encounter.advantageDetail : work.detail;
  return {assignment,title:stage?.title ?? work.title,
    shortTitle:work.kind === 'training' ? skills[work.skill] : stage?.shortTitle ?? work.shortTitle,
    detail,completed:isCompleted(state,assignment.id),lasting:isLasting(work)};
}

export type ActionView = ReturnType<typeof actionView>;

export function actionGroups(state:GameState, showCompleted:boolean) {
  const {place} = state.life;
  const here = places[place];
  const local = (Object.keys(activities) as ActivityId[]).filter(id => activities[id].place === place);
  return here.groups.map(([group,name]) => {
    const actions = group === 'travel'
      ? routesFrom(place).map(({destination}) => actionView(state,{id:'travel',destination}))
      : local.filter(id => {
        const work = activities[id];
        return (work.group ?? (work.kind === 'training' ? 'training' : 'main')) === group;
      }).map(id => actionView(state,{id}));
    return {name,actions:actions.filter(action => showCompleted || !action.completed)};
  });
}

export function locationDescription(state:GameState) {
  const here = world.places[state.life.place];
  return here.descriptions?.find(description => meets(state,description.when))?.text
    || here.description;
}

export function achievementView(state:GameState) {
  const earned: string[] = [];
  let next: {title:string; hint:string} | undefined;
  for (const milestone of milestones) {
    if (meets(state,milestone.earned)) earned.push(milestone.title);
    else if (!next && milestone.hints) {
      next = {title:milestone.title,hint:milestone.hints.find(hint => !hint.when || meets(state,hint.when))?.text ?? ''};
    }
  }
  return {earned,next};
}

export function encounterView(state:GameState, active:Active) {
  if (active.id === 'travel') return null;
  const work = activities[active.id];
  if (work.kind !== 'encounter') return null;
  const progress = encounterRounds(state,work.encounter,work.skill,active.elapsed);
  return {character:progress.character,characterMax:work.encounter.characterHealth,
    opponent:progress.opponent,opponentMax:work.encounter.opponentHealth,opponentName:work.encounter.opponent};
}
