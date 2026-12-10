export const budget = 60;
export const monthMs = 2000;
export const standingRequired = 2;
export const hallCost = 30;
export const skillXPPerMonth = 2;
export const xpPerLevel = 8;
export const skillCap = 3;
export const charterLevel = 2;
export const travel = {trackMonths:3, crossingMonths:2, skill:'athletics', xp:2} as const;
export const encounterHealth = {character:6, wolf:8};
export const workshop = {axePrice:8, spearTimber:2, sharpeningTimber:1, sharpeningPay:4, millPay:8};
export const cityRewards = {
  commission: {standing:2, coins:30},
  report: {standing:2, coins:20},
  paid: {coins:10},
};

export const places = {
  town: {name: 'Ashbrook', shortTitle: 'Ashbrook', description: 'To found a guild in Dunmere, first reopen the road. The bridge is out, and the mill and workshop can help.'},
  woods: {name: 'The Greywood', shortTitle: 'Greywood', description: 'The old timber track leads to a stand of straight pines and down to the river.'},
  river: {name: 'The River Crossing', shortTitle: 'Crossing', description: 'The old road meets a broken bridge. A wolf prowls the worksite.'},
  city: {name: 'Dunmere', shortTitle: 'Dunmere', description: 'The city issues guild charters to founders with standing and a hall.'},
} as const;

export type Place = keyof typeof places;
export const birthTowns = ['town','city'] as const;
export type Town = typeof birthTowns[number];
export type Tool = 'axe' | 'spear';
export const skills = {
  woodworking: 'Woodworking',
  arms: 'Arms',
  athletics: 'Athletics',
  fieldcraft: 'Fieldcraft',
  stewardship: 'Stewardship',
} as const;
export type Skill = keyof typeof skills;
export const tools: Record<Tool, string> = {axe: 'Mill axe', spear: 'Ash spear'};

export const exits: Record<Place, Place[]> = {
  town: ['woods'], woods: ['town', 'river'], river: ['woods', 'city'], city: ['river'],
};

export const bridgeStages = [
  {name: 'Clear the approach', shortTitle: 'Clear approach', months: 8, timber: 3, level:0},
  {name: 'Rebuild the supports', shortTitle: 'Build supports', months: 18, timber: 8, level:2},
  {name: 'Lay the deck', shortTitle: 'Lay deck', months: 14, timber: 6, level:1},
] as const;

type Activity = {place: Place; title: string; shortTitle: string; detail: string; skill: Skill} & (
  | {kind: 'work'; months: number; xp: number}
  | {kind: 'training'}
  | {kind: 'bridge' | 'encounter'; xp: number}
);

export const activities = {
  woodwork: {place:'town', title:'Practice joinery', shortTitle:'Joinery', detail:'Woodworking speeds up repairs. The bridge supports require level ' + bridgeStages[1].level + '.', kind:'training', skill:'woodworking'},
  spar: {place:'town', title:'Drill with the watchkeeper', shortTitle:'Sparring', detail:'Arms training makes the wolf encounter safer.', kind:'training', skill:'arms'},
  run: {place:'town', title:'Run the mill trail', shortTitle:'Trail run', detail:'Athletics shortens trips along the timber track.', kind:'training', skill:'athletics'},
  orient: {place:'woods', title:'Practice reading the land', shortTitle:'Fieldcraft', detail:'Fieldcraft speeds up surveying, tracking, and exploration.', kind:'training', skill:'fieldcraft'},
  charters: {place:'city', title:'Study guild charters', shortTitle:'Charters', detail:'Train Stewardship to qualify for the hall and speed up city business.', kind:'training', skill:'stewardship'},
  yard: {place:'city', title:'Practice at the boatyard', shortTitle:'Boatyard', detail:'Train Woodworking on the boatyard’s practice joints.', kind:'training', skill:'woodworking'},
  watch: {place:'city', title:'Drill with the city watch', shortTitle:'Watch drill', detail:'Train Arms with the Dunmere watch.', kind:'training', skill:'arms'},
  steps: {place:'city', title:'Run the river stairs', shortTitle:'Stair run', detail:'Train Athletics on the steps down to the river.', kind:'training', skill:'athletics'},
  mill: {place:'town', title:'Take a shift at the mill', shortTitle:'Mill shift', detail:'Earn ' + workshop.millPay + ' coins. Ask who used to maintain the bridge.', kind:'work', months:6, skill:'woodworking', xp:2},
  axe: {place:'town', title:'Buy a mill axe', shortTitle:'Buy axe', detail:'Spend ' + workshop.axePrice + ' coins. The axe doubles timber supply for this life.', kind:'work', months:3, skill:'stewardship', xp:2},
  spear: {place:'town', title:'Craft an ash spear', shortTitle:'Make spear', detail:'The spear helps in the wolf encounter and lasts for this life.', kind:'work', months:5, skill:'woodworking', xp:3},
  sharpen: {place:'town', title:'Sharpen the watchkeeper’s tools', shortTitle:'Sharpen tools', detail:'Earn ' + workshop.sharpeningPay + ' coins and practice woodworking.', kind:'work', months:4, skill:'woodworking', xp:3},
  survey: {place:'woods', title:'Survey the timber stand', shortTitle:'Survey timber', detail:'Mark the stand so the mill can supply timber for this life.', kind:'work', months:5, skill:'fieldcraft', xp:4},
  tracks: {place:'woods', title:'Follow the wolf tracks', shortTitle:'Wolf tracks', detail:'Find a safer approach to the crossing for this life.', kind:'work', months:4, skill:'fieldcraft', xp:3},
  ferry: {place:'river', title:'Explore the old ferry landing', shortTitle:'Ferry landing', detail:'Look for a record of the crossing before the bridge was built.', kind:'work', months:5, skill:'fieldcraft', xp:3},
  wolf: {place:'river', title:'Drive off the wolf', shortTitle:'Face wolf', detail:'A spear, Arms level 1, or knowledge of its tracks can give you the advantage.', kind:'encounter', skill:'arms', xp:4},
  bridge: {place:'river', title:'Repair the bridge', shortTitle:'Repair bridge', detail:'Completed stages survive into the next life.', kind:'bridge', skill:'woodworking', xp:4},
  commission: {place:'city', title:'Repair municipal equipment', shortTitle:'City repairs', detail:'Earn ' + cityRewards.commission.standing + ' standing and ' + cityRewards.commission.coins + ' coins.', kind:'work', months:16, skill:'woodworking', xp:5},
  report: {place:'city', title:'File the bridge report', shortTitle:'Bridge report', detail:'Earn ' + cityRewards.report.standing + ' standing and ' + cityRewards.report.coins + ' coins for reopening the crossing.', kind:'work', months:6, skill:'stewardship', xp:4},
  paid: {place:'city', title:'Take a city work shift', shortTitle:'Paid work', detail:'Earn ' + cityRewards.paid.coins + ' coins.', kind:'work', months:8, skill:'stewardship', xp:3},
  hall: {place:'city', title:'Reserve a modest hall', shortTitle:'Reserve hall', detail:'Spend ' + hallCost + ' coins once you have ' + standingRequired + ' standing and Stewardship ' + charterLevel + '.', kind:'work', months:4, skill:'stewardship', xp:3},
  found: {place:'city', title:'Found the guild', shortTitle:'Found guild', detail:'Register the charter and establish your headquarters.', kind:'work', months:3, skill:'stewardship', xp:4},
} satisfies Record<string, Activity>;

export type ActivityId = keyof typeof activities;

export const lastingActivities = new Set<ActivityId>([
  'ferry','wolf','bridge','found',
]);
