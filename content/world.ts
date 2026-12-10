export const budget = 60;
export const monthMs = 2000;
export const skillXPPerMonth = 2;
export const xpPerLevel = 8;
export const skillCap = 3;

const standingRequired = 2;
const hallCost = 30;
const charterLevel = 2;
const axePrice = 8;
const millPay = 8;
const sharpeningPay = 4;
const cityRewards = {commission:{standing:2,coins:30}, report:{standing:2,coins:20}, paid:{coins:10}};

export const skills = {
  woodworking:'Woodworking', arms:'Arms', athletics:'Athletics', fieldcraft:'Fieldcraft', stewardship:'Stewardship',
} as const;
export type Skill = keyof typeof skills;
export const tools = {axe:'Mill axe', spear:'Ash spear'} as const;
export type Tool = keyof typeof tools;

export const flags = ['ferry','wolfCleared','guild'] as const;
export type Flag = typeof flags[number];

export const places = {
  town: {
    name:'Ashbrook', shortTitle:'Ashbrook', birthplace:true,
    description:'To found a guild in Dunmere, first reopen the road. The bridge is out, and the mill and workshop can help.',
    groups:[['travel','Road to the crossing'],['main','Main objective'],['optional','Around town'],['training','Training']],
  },
  woods: {
    name:'The Greywood', shortTitle:'Greywood',
    description:'The old timber track leads to a stand of straight pines and down to the river.',
    groups:[['main','Main objective'],['optional','Explore'],['training','Training'],['travel','Travel']],
  },
  river: {
    name:'The River Crossing', shortTitle:'Crossing',
    description:'The old road meets a broken bridge. A wolf prowls the worksite.',
    groups:[['main','Main objective'],['optional','Explore'],['training','Training'],['travel','Travel']],
    descriptions:[
      {when:{kind:'project',id:'bridge'}, text:'The repaired bridge carries the road into Dunmere.'},
      {when:{kind:'flag',id:'wolfCleared'}, text:'The wolf is gone. You can work on the bridge.'},
    ],
  },
  city: {
    name:'Dunmere', shortTitle:'Dunmere', birthplace:true,
    description:'The city issues guild charters to founders with standing and a hall.',
    groups:[['main','Guild charter'],['optional','Explore'],['training','Training'],['travel','Travel']],
  },
} as const;
export type Place = keyof typeof places;
export type Town = {[P in Place]: typeof places[P] extends {birthplace:true} ? P : never}[Place];
export const startingTown: Town = 'town';
export const victoryFlag: Flag = 'guild';
export const endingTitle = 'The guild is founded';
export const endingDetail = 'Your guild has a home in Dunmere.';
export const inheritanceSummary = 'Completed bridge stages, lasting records, and visited towns carry forward. Resource surveys, skills, tools, coins, standing, and unfinished activities reset.';

export type ActionGroup = 'main' | 'optional' | 'training';
export type Counter = 'coins' | 'standing';
export type Rule<Id extends string = ActivityId> = (
  | {kind:'done'; id:Id}
  | {kind:'flag'; id:Flag}
  | {kind:'tool'; id:Tool}
  | {kind:'project'; id:ProjectId; stages?:number}
  | {kind:'skill'; skill:Skill; level:number}
  | {kind:'counter'; counter:Counter; atLeast:number}
  | {kind:'visited' | 'location'; place:Place}
) & {not?:boolean};

type Requirement<Id extends string> = Rule<Id> & {message:string};
export type Effect =
  | {kind:'counter'; counter:Counter; amount:number}
  | {kind:'tool'; id:Tool}
  | {kind:'flag'; id:Flag};

type Material = {resource:ResourceId; amount:number};
type Work = {months:number; speedPerLevel?:number; material?:Material};
export type Activity<Id extends string = ActivityId> = {
  place:Place; title:string; detail:string; skill:Skill; group?:ActionGroup;
  requirements?:readonly Requirement<Id>[];
  effects?:readonly Effect[];
  completionMessage?:string;
  once?:boolean;
} & (
  | {kind:'training'}
  | ({kind:'work'; xp:number; shortTitle:string} & Work)
  | {kind:'project'; xp:number; shortTitle:string; project:ProjectId; speedPerLevel:number}
  | {kind:'encounter'; xp:number; shortTitle:string; encounter:Encounter<Id>}
);

export type Encounter<Id extends string = ActivityId> = {
  opponent:string; characterHealth:number; opponentHealth:number;
  strike:number; counter:number; trainedCounter:number;
  bonuses:readonly {when:Rule<Id>; strike?:number; minimumLevel?:number; counter?:number}[];
  advantageDetail:string; successMessage:string; failureMessage:string;
};

const projectDefinitions = {
  bridge:{
    stages:[
      {title:'Clear the approach', shortTitle:'Clear approach', months:8, material:{resource:'timber',amount:3}, level:0},
      {title:'Rebuild the supports', shortTitle:'Build supports', months:18, material:{resource:'timber',amount:8}, level:2},
      {title:'Lay the deck', shortTitle:'Lay deck', months:14, material:{resource:'timber',amount:6}, level:1},
    ],
    doneMessage:'The bridge is open. Dunmere is now within reach.',
  },
} as const;
export type ProjectId = keyof typeof projectDefinitions;
type ProjectStage = Work & {title:string; shortTitle:string; level:number};
export const projects: Record<ProjectId,{stages:readonly ProjectStage[]; doneMessage:string}> = projectDefinitions;

const resourceDefinitions = {
  timber:{label:'timber', rate:1, available:{kind:'done',id:'survey'}, bonus:{when:{kind:'tool',id:'axe'},factor:2},
    unavailable:'Survey the timber stand first'},
} as const;
export type ResourceId = keyof typeof resourceDefinitions;

const activityDefinitions = {
  woodwork:{place:'town', title:'Practice joinery', detail:'Woodworking speeds up repairs. The bridge supports require level '+projects.bridge.stages[1].level+'.', kind:'training', skill:'woodworking'},
  spar:{place:'town', title:'Drill with the watchkeeper', detail:'Arms training makes the wolf encounter safer.', kind:'training', skill:'arms'},
  run:{place:'town', title:'Run the mill trail', detail:'Athletics shortens trips along the timber track.', kind:'training', skill:'athletics'},
  orient:{place:'woods', title:'Practice reading the land', detail:'Fieldcraft speeds up surveying, tracking, and exploration.', kind:'training', skill:'fieldcraft'},
  charters:{place:'city', title:'Study guild charters', detail:'Train Stewardship to qualify for the hall and speed up city business.', kind:'training', skill:'stewardship'},
  yard:{place:'city', title:'Practice at the boatyard', detail:'Train Woodworking on the boatyard’s practice joints.', kind:'training', skill:'woodworking'},
  watch:{place:'city', title:'Drill with the city watch', detail:'Train Arms with the Dunmere watch.', kind:'training', skill:'arms'},
  steps:{place:'city', title:'Run the river stairs', detail:'Train Athletics on the steps down to the river.', kind:'training', skill:'athletics'},
  mill:{place:'town', title:'Take a shift at the mill', shortTitle:'Mill shift', detail:'Earn '+millPay+' coins. Ask who used to maintain the bridge.',
    kind:'work', months:6, skill:'woodworking', xp:2, group:'optional', effects:[{kind:'counter',counter:'coins',amount:millPay}],
    completionMessage:'The mill paid '+millPay+' coins. Its workers used to supply timber for the old bridge.'},
  axe:{place:'town', title:'Buy a mill axe', shortTitle:'Buy axe', detail:'Spend '+axePrice+' coins. The axe doubles timber supply for this life.',
    kind:'work', months:3, skill:'stewardship', xp:2, group:'optional',
    effects:[{kind:'counter',counter:'coins',amount:-axePrice},{kind:'tool',id:'axe'}]},
  spear:{place:'town', title:'Craft an ash spear', shortTitle:'Make spear', detail:'The spear helps in the wolf encounter and lasts for this life.',
    kind:'work', months:5, speedPerLevel:2, skill:'woodworking', xp:3, group:'optional',
    material:{resource:'timber',amount:2}, effects:[{kind:'tool',id:'spear'}]},
  sharpen:{place:'town', title:'Sharpen the watchkeeper’s tools', shortTitle:'Sharpen tools', detail:'Earn '+sharpeningPay+' coins and practice woodworking.',
    kind:'work', months:4, skill:'woodworking', xp:3, group:'optional', once:true,
    material:{resource:'timber',amount:1}, effects:[{kind:'counter',counter:'coins',amount:sharpeningPay}]},
  survey:{place:'woods', title:'Survey the timber stand', shortTitle:'Survey timber', detail:'Mark the stand so the mill can supply timber for this life.',
    kind:'work', months:5, skill:'fieldcraft', xp:4, once:true},
  tracks:{place:'woods', title:'Follow the wolf tracks', shortTitle:'Wolf tracks', detail:'Find a safer approach to the crossing for this life.',
    kind:'work', months:4, skill:'fieldcraft', xp:3, group:'optional', once:true},
  ferry:{place:'river', title:'Explore the old ferry landing', shortTitle:'Ferry landing', detail:'Look for a record of the crossing before the bridge was built.',
    kind:'work', months:5, skill:'fieldcraft', xp:3, group:'optional',
    effects:[{kind:'flag',id:'ferry'}], completionMessage:'You found a ferry ledger that names the families who once kept the crossing open.'},
  wolf:{place:'river', title:'Drive off the wolf', shortTitle:'Face wolf', detail:'A spear, Arms level 1, or knowledge of its tracks can give you the advantage.',
    kind:'encounter', skill:'arms', xp:4, effects:[{kind:'flag',id:'wolfCleared'}],
    encounter:{opponent:'Wolf', characterHealth:6, opponentHealth:8, strike:2, counter:3, trainedCounter:2,
      bonuses:[{when:{kind:'tool',id:'spear'},strike:2},{when:{kind:'done',id:'tracks'},minimumLevel:1,counter:2}],
      advantageDetail:'You have an advantage. Clear the approach so bridge work can begin.',
      successMessage:'The wolf retreated into the Greywood. The worksite is clear.',
      failureMessage:'The wolf forced you to retreat. Try a spear, Arms training, or following its tracks.'}},
  bridge:{place:'river', title:'Repair the bridge', shortTitle:'Repair bridge', detail:'Finish this stage so the next life can take up the work from here.',
    kind:'project', project:'bridge', speedPerLevel:2, skill:'woodworking', xp:4,
    requirements:[{kind:'flag',id:'wolfCleared',message:'Clear the wolf from the worksite'}]},
  commission:{place:'city', title:'Repair municipal equipment', shortTitle:'City repairs',
    detail:'Earn '+cityRewards.commission.standing+' standing and '+cityRewards.commission.coins+' coins.',
    kind:'work', months:16, speedPerLevel:2, skill:'woodworking', xp:5, once:true,
    effects:[{kind:'counter',counter:'coins',amount:cityRewards.commission.coins},{kind:'counter',counter:'standing',amount:cityRewards.commission.standing}]},
  report:{place:'city', title:'File the bridge report', shortTitle:'Bridge report',
    detail:'Earn '+cityRewards.report.standing+' standing and '+cityRewards.report.coins+' coins for reopening the crossing.',
    kind:'work', months:6, skill:'stewardship', xp:4, once:true,
    effects:[{kind:'counter',counter:'coins',amount:cityRewards.report.coins},{kind:'counter',counter:'standing',amount:cityRewards.report.standing}]},
  paid:{place:'city', title:'Take a city work shift', shortTitle:'Paid work', detail:'Earn '+cityRewards.paid.coins+' coins.',
    kind:'work', months:8, skill:'stewardship', xp:3, effects:[{kind:'counter',counter:'coins',amount:cityRewards.paid.coins}]},
  hall:{place:'city', title:'Reserve a modest hall', shortTitle:'Reserve hall',
    detail:'Spend '+hallCost+' coins once you have '+standingRequired+' standing and Stewardship '+charterLevel+'.',
    kind:'work', months:4, skill:'stewardship', xp:3, once:true,
    requirements:[
      {kind:'skill',skill:'stewardship',level:charterLevel,message:'Requires Stewardship '+charterLevel},
      {kind:'counter',counter:'standing',atLeast:standingRequired,message:'Requires '+standingRequired+' standing'},
    ], effects:[{kind:'counter',counter:'coins',amount:-hallCost}]},
  found:{place:'city', title:'Found the guild', shortTitle:'Found guild', detail:'Register the charter and establish your headquarters.',
    kind:'work', months:3, skill:'stewardship', xp:4,
    requirements:[{kind:'done',id:'hall',message:'Reserve a hall first'}], effects:[{kind:'flag',id:'guild'}]},
} as const satisfies Record<string,Activity<string>>;

export type ActivityId = keyof typeof activityDefinitions;
export const activities: Record<ActivityId,Activity> = activityDefinitions;
export const resources: Record<ResourceId,{label:string; rate:number; available:Rule; bonus?:{when:Rule;factor:number}; unavailable:string}> = resourceDefinitions;

type Route = {between:readonly [Place,Place]; months:number; skill:Skill; xp:number; requirements?:readonly Requirement<ActivityId>[]};
export const routes: readonly Route[] = [
  {between:['town','woods'],months:3,skill:'athletics',xp:2},
  {between:['woods','river'],months:3,skill:'athletics',xp:2},
  {between:['river','city'],months:2,skill:'athletics',xp:2,
    requirements:[{kind:'project',id:'bridge',message:'Finish the bridge first'}]},
];

type Milestone = {title:string; earned:Rule; hints?:readonly {when?:Rule; text:string}[]};
export const milestones: readonly Milestone[] = [
  {title:'Drive off the wolf',earned:{kind:'flag',id:'wolfCleared'},hints:[
    {when:{kind:'done',id:'survey',not:true},text:'Survey timber in the Greywood on the way. Follow the wolf tracks, train Arms, or make a spear before facing the wolf.'},
    {text:'Follow the wolf tracks, train Arms, or make a spear before facing the wolf.'},
  ]},
  ...projects.bridge.stages.map((stage,index): Milestone => ({
    title:stage.title,earned:{kind:'project',id:'bridge',stages:index+1},hints:[
      {when:{kind:'done',id:'survey',not:true},text:'Survey the timber stand in the Greywood this life.'},
      {when:{kind:'skill',skill:'woodworking',level:stage.level,not:true},text:'Train Woodworking to level '+stage.level+'.'},
      {text:'Go to the crossing and begin the bridge work.'},
    ],
  })),
  {title:'Reach Dunmere',earned:{kind:'visited',place:'city'},hints:[
    {text:'Cross the repaired bridge. Dunmere becomes a choice for your next birthplace.'},
  ]},
  {title:'Found the guild',earned:{kind:'flag',id:'guild'},hints:[
    {when:{kind:'location',place:'city',not:true},text:'Travel to Dunmere to work on the charter.'},
    {when:{kind:'done',id:'hall'},text:'Register the charter at the reserved hall.'},
    {when:{kind:'skill',skill:'stewardship',level:charterLevel,not:true},text:'Study guild charters to reach Stewardship '+charterLevel+'.'},
    {when:{kind:'counter',counter:'standing',atLeast:standingRequired,not:true},text:'Earn '+standingRequired+' standing and '+hallCost+' coins through repairs or the bridge report and paid work.'},
    {when:{kind:'counter',counter:'coins',atLeast:hallCost,not:true},text:'Earn '+standingRequired+' standing and '+hallCost+' coins through repairs or the bridge report and paid work.'},
    {text:'Reserve a hall in Dunmere.'},
  ]},
  {title:'Discover the old ferry ledger',earned:{kind:'flag',id:'ferry'}},
];
