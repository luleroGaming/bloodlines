import type {Activity as ActivityDefinition, Counter, Effect as WorldEffect, Encounter as EncounterDefinition, Rule as WorldRule, WorldDefinition, WorldKeys} from './rules.js';

const saveVersion = 5;
export type Assignment<K extends WorldKeys> = {id:'travel'; destination:K['place']} | {id:K['activity']; target?:number};
export type Active<K extends WorldKeys> = Assignment<K> & {elapsed:number; months:number | null; gatheringMonths:number; trainingRate?:number};
type World<K extends WorldKeys> = {flags:K['flag'][]; towns:K['place'][]; projects:Partial<Record<K['project'],number>>};
type Life<K extends WorldKeys> = {
  number:number; place:K['place']; age:number; xp:Record<K['skill'],number>; coins:number; standing:number;
  tools:K['tool'][]; done:K['activity'][]; active:Active<K> | null; ended:boolean;
};
export type GameState<K extends WorldKeys> = {version:typeof saveVersion; world:World<K>; life:Life<K>};

export function createGame<K extends WorldKeys>(definition:WorldDefinition<K>) {
  const {activities,budget,flags,places,projects,resources,routes,skillCap,skills,skillXPPerMonth,startingTown,tools,victoryFlag,xpPerLevel} = definition;
  type State = GameState<K>;
  type CurrentAssignment = Assignment<K>;
  type CurrentActivity = Active<K>;
  type Life = State['life'];
  type Place = K['place'];
  type Skill = K['skill'];
  type ActivityId = K['activity'];
  type ProjectId = K['project'];
  type ResourceId = K['resource'];
  type Activity = ActivityDefinition<K>;
  type Rule = WorldRule<K>;
  type Effect = WorldEffect<K>;
  type Encounter = EncounterDefinition<K>;

  type Completion = {id:CurrentActivity['id']; message:string};
  type Availability = {status:'available' | 'busy' | 'blocked' | 'completed'; reason:string};
  type Offer = {
    months:number | null; material?:{resource:ResourceId; amount:number; rate:number};
    gatheringMonths:number; skill?:Skill; xp:number; trainingRate?:number;
  } & Availability;

  const skillIds = Object.keys(skills) as Skill[];
  const xpCap = skillCap * xpPerLevel;
  const skillLevel = (xp:number) => Math.floor(xp / xpPerLevel);
  const projectCount = (state:State, id:ProjectId) => state.world.projects[id] ?? 0;
  const isFinished = (state:State) => state.world.flags.includes(victoryFlag);
  function isTown(place:Place) {
    const entry = places[place];
    return 'birthplace' in entry && entry.birthplace === true;
  }
  const trainingSpeed = (level:number) => skillXPPerMonth + Math.min(3,Math.floor(level / 2));

  function newLife(number:number, place:Place): Life {
    const xp = Object.fromEntries(skillIds.map(skill => [skill,0])) as Life['xp'];
    return {number,place,age:0,xp,coins:0,standing:0,tools:[],done:[],active:null,ended:false};
  }

  function newGame(): State {
    return {version:saveVersion,world:{flags:[],towns:[startingTown],projects:{}},life:newLife(1,startingTown)};
  }

  function meets(state:State, rule:Rule): boolean {
    const {life,world} = state;
    let met: boolean;
    switch (rule.kind) {
      case 'done': met = life.done.includes(rule.id); break;
      case 'flag': met = world.flags.includes(rule.id); break;
      case 'tool': met = life.tools.includes(rule.id); break;
      case 'project': met = projectCount(state,rule.id) >= (rule.stages ?? projects[rule.id].stages.length); break;
      case 'skill': met = skillLevel(life.xp[rule.skill]) >= rule.level; break;
      case 'counter': met = life[rule.counter] >= rule.atLeast; break;
      case 'visited': met = isTown(rule.place) && world.towns.includes(rule.place); break;
      case 'location': met = life.place === rule.place; break;
    }
    return rule.not ? !met : met;
  }

  function routesFrom(place:Place) {
    return routes.flatMap(route => {
      const [first,second] = route.between;
      if (place === first) return [{route,destination:second}];
      if (place === second) return [{route,destination:first}];
      return [];
    });
  }

  function routeTo(place:Place, destination:Place) {
    return routesFrom(place).find(exit => exit.destination === destination)?.route;
  }

  function supplyRate(state:State, resource:ResourceId) {
    const {available,rate,bonus} = resources[resource];
    return meets(state,available) ? rate * (bonus && meets(state,bonus.when) ? bonus.factor : 1) : 0;
  }

  function encounterRounds(state:State, data:Encounter, skill:Skill, rounds:number) {
    const level = skillLevel(state.life.xp[skill]);
    let strike = data.strike;
    let technique = level;
    let counter = level ? data.trainedCounter : data.counter;
    for (const bonus of data.bonuses) {
      if (!meets(state,bonus.when)) continue;
      strike += bonus.strike ?? 0;
      technique = Math.max(technique,bonus.minimumLevel ?? 0);
      counter = Math.min(counter,bonus.counter ?? counter);
    }
    strike += technique;
    const roundsToWin = Math.ceil(data.opponentHealth / strike);
    const roundsToLose = Math.ceil(data.characterHealth / counter);
    const duration = Math.min(roundsToWin,roundsToLose);
    const elapsed = Math.min(rounds,duration);
    return {
      duration, advantage:roundsToWin <= roundsToLose,
      character:Math.max(0,data.characterHealth - Math.min(elapsed,roundsToWin - 1) * counter),
      opponent:Math.max(0,data.opponentHealth - elapsed * strike),
    };
  }

  function stageFor(state:State, work:Extract<Activity,{kind:'project'}>) {
    return projects[work.project].stages[projectCount(state,work.project)];
  }

  function isCompleted(state:State, id:ActivityId) {
    const work = activities[id];
    if (state.life.done.includes(id)) return true;
    if (work.kind === 'project') return !stageFor(state,work);
    const awards = work.effects?.filter(effect => effect.kind !== 'counter') ?? [];
    return awards.length > 0 && awards.every(effect => meets(state,effect));
  }

  function isLasting(work:Activity) {
    return work.kind === 'project' || !!work.effects?.some(effect => effect.kind === 'flag');
  }

  function paymentBlock(state:State, work:Activity) {
    const cost = new Map<Counter,number>();
    for (const effect of work.effects ?? []) {
      if (effect.kind === 'counter' && effect.amount < 0) {
        cost.set(effect.counter,(cost.get(effect.counter) ?? 0) - effect.amount);
      }
    }
    for (const [counter,amount] of cost) {
      if (state.life[counter] < amount) return 'Requires ' + amount + ' ' + counter;
    }
    return '';
  }

  function availability(state:State, reason:string, completed = false): Availability {
    if (state.life.ended || isFinished(state)) return {status:'blocked',reason:'This life has ended'};
    if (completed) return {status:'completed',reason:'Completed'};
    if (reason) return {status:'blocked',reason};
    if (state.life.active) return {status:'busy',reason:'An activity is running'};
    return {status:'available',reason:''};
  }

  function offer(state:State, assignment:CurrentAssignment): Offer {
    const {life} = state;
    if ('destination' in assignment) {
      const route = routeTo(life.place,assignment.destination);
      if (!route) return {months:0,gatheringMonths:0,xp:0,...availability(state,'No route from here')};
      const reason = route.requirements?.find(rule => !meets(state,rule))?.message ?? '';
      return {
        months:Math.max(1,route.months - skillLevel(life.xp[route.skill])),
        gatheringMonths:0, skill:route.skill, xp:route.xp, ...availability(state,reason),
      };
    }
    const work = activities[assignment.id];
    const level = skillLevel(life.xp[work.skill]);
    const stage = work.kind === 'project' ? stageFor(state,work) : undefined;
    const bill = work.kind === 'work' ? work.material : stage?.material;
    const material = bill && {...bill,rate:supplyRate(state,bill.resource)};
    const gatheringMonths = material?.rate ? material.amount / material.rate : 0;
    let trainingRate;
    let months;
    switch (work.kind) {
      case 'training':
        trainingRate = trainingSpeed(level);
        months = assignment.target === undefined ? null
          : Math.max(0,Math.ceil((assignment.target * xpPerLevel - life.xp[work.skill]) / trainingRate));
        break;
      case 'project': months = stage ? Math.max(1,stage.months - level * work.speedPerLevel) : 0; break;
      case 'encounter': months = encounterRounds(state,work.encounter,work.skill,0).duration; break;
      case 'work': months = Math.max(1,work.months - level * (work.speedPerLevel ?? 1)); break;
    }
    let reason = work.requirements?.find(rule => !meets(state,rule))?.message ?? '';
    if (life.place !== work.place) reason = 'Available elsewhere';
    else if (!reason && stage && level < stage.level) reason = 'Requires ' + skills[work.skill] + ' ' + stage.level;
    else if (!reason && material && !material.rate) reason = resources[material.resource].unavailable;
    else if (!reason && work.kind === 'training') {
      if (level >= skillCap) reason = 'At the level ' + skillCap + ' cap';
      else if (assignment.target !== undefined && assignment.target > skillCap) reason = 'The current skill cap is level ' + skillCap;
      else if (assignment.target !== undefined && (!Number.isSafeInteger(assignment.target) || !months)) reason = 'Choose a higher whole level';
    }
    if (!reason) reason = paymentBlock(state,work);
    const completed = life.place === work.place && isCompleted(state,assignment.id);
    return {months:months === null ? null : months + gatheringMonths,
      material,gatheringMonths,skill:work.skill,xp:'xp' in work ? work.xp : 0,trainingRate,
      ...availability(state,reason,completed)};
  }

  function start(state:State, assignment:CurrentAssignment) {
    const {months,reason,gatheringMonths,trainingRate} = offer(state,assignment);
    if (reason) return false;
    state.life.active = {...assignment,elapsed:0,months,gatheringMonths,trainingRate};
    return true;
  }

  function applyEffect(state:State, effect:Effect) {
    const {life,world} = state;
    if (effect.kind === 'counter') life[effect.counter] += effect.amount;
    else if (effect.kind === 'tool' && !life.tools.includes(effect.id)) life.tools.push(effect.id);
    else if (effect.kind === 'flag' && !world.flags.includes(effect.id)) world.flags.push(effect.id);
  }

  function complete(state:State, active:CurrentActivity): Completion {
    const {life,world} = state;
    const {id} = active;
    if ('destination' in active) {
      life.place = active.destination;
      if (isTown(life.place) && !world.towns.includes(life.place)) world.towns.push(life.place);
      return {id,message:'You arrived.'};
    }
    const work = activities[id];
    let message = work.completionMessage ?? work.title + ' — complete.';
    if (work.kind === 'encounter') {
      if (encounterRounds(state,work.encounter,work.skill,active.elapsed).opponent > 0) {
        return {id,message:work.encounter.failureMessage};
      }
      message = work.encounter.successMessage;
    } else if (work.kind === 'project') {
      const stage = stageFor(state,work);
      const project = projects[work.project];
      world.projects[work.project] = projectCount(state,work.project) + 1;
      message = projectCount(state,work.project) === project.stages.length ? project.doneMessage : stage.title + ' is complete.';
    } else if (work.kind === 'training') {
      message = 'Reached ' + work.skill + ' level ' + skillLevel(life.xp[work.skill]) + '.';
    }
    for (const effect of work.effects ?? []) applyEffect(state,effect);
    if (work.once) life.done.push(id);
    return {id,message};
  }

  function advanceMonth(state:State): Completion | null {
    const {life} = state;
    const {active} = life;
    if (!active || life.ended || isFinished(state)) return null;
    life.age++;
    active.elapsed++;
    const work = 'destination' in active ? routeTo(life.place,active.destination)! : activities[active.id];
    const training = 'kind' in work && work.kind === 'training';
    if (training) life.xp[work.skill] = Math.min(xpCap,life.xp[work.skill] + (active.trainingRate ?? skillXPPerMonth));
    let result = null;
    if ((training && life.xp[work.skill] >= xpCap) || (active.months !== null && active.elapsed >= active.months)) {
      life.active = null;
      result = complete(state,active);
      if ('xp' in work) life.xp[work.skill] = Math.min(xpCap,life.xp[work.skill] + work.xp);
    }
    if (life.age >= budget && !isFinished(state)) endLife(state);
    return result;
  }

  function cancel(state:State) {
    if (!state.life.active) return false;
    state.life.active = null;
    return true;
  }

  function endLife(state:State) {
    if (state.life.ended || isFinished(state)) return false;
    state.life.active = null;
    state.life.ended = true;
    return true;
  }

  function nextLife(state:State, town:Place = startingTown) {
    if (!state.life.ended || isFinished(state) || !state.world.towns.includes(town)) return false;
    state.life = newLife(state.life.number + 1,town);
    return true;
  }

  function record(value:unknown): value is Record<string,unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function integer(value:unknown): value is number {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
  }

  function list(value:unknown, allowed:readonly string[]): value is string[] {
    return Array.isArray(value) && value.every(item => typeof item === 'string' && allowed.includes(item))
      && new Set(value).size === value.length;
  }

  function validActive(value:unknown, state:State) {
    const {life} = state;
    if (value === null) return true;
    if (!record(value) || !integer(value.elapsed) || value.elapsed > life.age || life.ended || isFinished(state)) return false;
    if (typeof value.gatheringMonths !== 'number' || !Number.isFinite(value.gatheringMonths) || value.gatheringMonths < 0) return false;
    const finite = typeof value.months === 'number' && Number.isFinite(value.months) && value.months > value.elapsed
      && value.gatheringMonths < value.months;
    if (Object.hasOwn(value,'destination')) {
      return value.id === 'travel' && finite && typeof value.destination === 'string' && !!routeTo(life.place,value.destination as Place);
    }
    if (typeof value.id !== 'string' || !Object.hasOwn(activities,value.id)) return false;
    const id = value.id as ActivityId;
    const work = activities[id];
    if (work.place !== life.place || isCompleted(state,id)) return false;
    if (work.kind === 'training') {
      if (!integer(value.trainingRate) || value.trainingRate < skillXPPerMonth || value.trainingRate > trainingSpeed(6)) return false;
      return value.target === undefined ? value.months === null : finite && integer(value.target) && value.target <= skillCap;
    }
    // An older activity can have a different quote. Keep its saved duration and check that deductions are still affordable.
    return finite && !paymentBlock(state,work);
  }

  function readSnapshot(value:unknown): State | null {
    if (!record(value) || value.version !== saveVersion || !record(value.world) || !record(value.life)) return null;
    const {world,life} = value;
    const knownTowns = (Object.keys(places) as Place[]).filter(isTown);
    if (!list(world.flags,flags) || !list(world.towns,knownTowns) || !world.towns.includes(startingTown)
      || !record(world.projects) || !Object.entries(world.projects).every(([id,count]) =>
        Object.hasOwn(projects,id) && integer(count) && count <= projects[id as ProjectId].stages.length)) return null;
    if (!integer(life.number) || life.number < 1 || !integer(life.age) || life.age > budget
      || typeof life.place !== 'string' || !Object.hasOwn(places,life.place)
      || !integer(life.coins) || !integer(life.standing) || !list(life.tools,Object.keys(tools))
      || !record(life.xp) || typeof life.ended !== 'boolean' || !list(life.done,Object.keys(activities))) return null;
    const xp = life.xp;
    if (!skillIds.every(skill => !Object.hasOwn(xp,skill) || (integer(xp[skill]) && Number(xp[skill]) <= xpCap))) return null;
    const state = {...value,life:{...life,xp:Object.fromEntries(skillIds.map(skill => [skill,xp[skill] ?? 0]))}} as State;
    if ((life.age === budget && !life.ended && !isFinished(state)) || !validActive(life.active,state)) return null;
    return state;
  }

  return {skillIds,skillLevel,projectCount,isFinished,newGame,meets,routesFrom,encounterRounds,
    stageFor,isCompleted,isLasting,offer,start,advanceMonth,cancel,endLife,nextLife,readSnapshot};
}
