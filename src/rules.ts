export type WorldKeys = {
  activity:string; place:string; skill:string; tool:string; flag:string; project:string; resource:string;
};

export type ActionGroup = 'main' | 'optional' | 'training';
export type Counter = 'coins' | 'standing';

export type Rule<K extends WorldKeys> = (
  | {kind:'done'; id:K['activity']}
  | {kind:'flag'; id:K['flag']}
  | {kind:'tool'; id:K['tool']}
  | {kind:'project'; id:K['project']; stages?:number}
  | {kind:'skill'; skill:K['skill']; level:number}
  | {kind:'counter'; counter:Counter; atLeast:number}
  | {kind:'visited' | 'location'; place:K['place']}
) & {not?:boolean};

type Requirement<K extends WorldKeys> = Rule<K> & {message:string};

export type Effect<K extends WorldKeys> =
  | {kind:'counter'; counter:Counter; amount:number}
  | {kind:'tool'; id:K['tool']}
  | {kind:'flag'; id:K['flag']};

type Work<K extends WorldKeys> = {months:number; speedPerLevel?:number; material?:{resource:K['resource']; amount:number}};

export type Activity<K extends WorldKeys> = {
  place:K['place']; title:string; detail:string; skill:K['skill']; group?:ActionGroup;
  requirements?:readonly Requirement<K>[];
  effects?:readonly Effect<K>[];
  completionMessage?:string;
  once?:boolean;
} & (
  | {kind:'training'}
  | ({kind:'work'; xp:number; shortTitle:string} & Work<K>)
  | {kind:'project'; xp:number; shortTitle:string; project:K['project']; speedPerLevel:number}
  | {kind:'encounter'; xp:number; shortTitle:string; encounter:Encounter<K>}
);

export type Encounter<K extends WorldKeys> = {
  opponent:string; characterHealth:number; opponentHealth:number;
  strike:number; counter:number; trainedCounter:number;
  bonuses:readonly {when:Rule<K>; strike?:number; minimumLevel?:number; counter?:number}[];
  advantageDetail:string; successMessage:string; failureMessage:string;
};

export type PlaceDefinition<K extends WorldKeys> = {
  name:string; shortTitle:string; description:string; birthplace?:boolean;
  groups:readonly (readonly [ActionGroup | 'travel',string])[];
  descriptions?:readonly {when:Rule<K>; text:string}[];
};

export type Project<K extends WorldKeys> = {
  stages:readonly (Work<K> & {title:string; shortTitle:string; level:number})[];
  doneMessage:string;
};

export type Resource<K extends WorldKeys> = {
  label:string; rate:number; available:Rule<K>;
  bonus?:{when:Rule<K>; factor:number}; unavailable:string;
};

export type Route<K extends WorldKeys> = {
  between:readonly [K['place'],K['place']]; months:number; skill:K['skill']; xp:number;
  requirements?:readonly Requirement<K>[];
};

export type Milestone<K extends WorldKeys> = {
  title:string; earned:Rule<K>; hints?:readonly {when?:Rule<K>; text:string}[];
};

export type WorldDefinition<K extends WorldKeys> = {
  budget:number; skillCap:number; skillXPPerMonth:number; xpPerLevel:number;
  startingTown:K['place']; victoryFlag:K['flag']; flags:readonly K['flag'][];
  skills:Record<K['skill'],string>; tools:Record<K['tool'],string>;
  places:Record<K['place'],PlaceDefinition<K>>;
  activities:Record<K['activity'],Activity<K>>;
  projects:Record<K['project'],Project<K>>;
  resources:Record<K['resource'],Resource<K>>;
  routes:readonly Route<K>[];
};
