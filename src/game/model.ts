export const attributes = ['STR', 'DEX', 'END', 'INT', 'CHA'] as const;
export type Attribute = (typeof attributes)[number];
export const materials = ['gold', 'stamina', 'wood', 'stone', 'ore', 'metal', 'herb'] as const;
export type Material = (typeof materials)[number];
export type Rates = Partial<Record<Material, number>>;
export const saveVersion = 2;
export type Mode = 'P' | 'A' | 'F' | 'E' | 'K';
export type Profile = {
  speed?: number;
  make?: Rates;
  use?: Rates;
  perStep?: Rates;
  makePerStep?: Rates;
  xp?: Partial<Record<Attribute, number>>;
};
export type Group = 'town' | 'training' | 'work' | 'territory' | 'craft' | 'recruitment';
export type Context = {
  level: (id: string) => number;
  attr: (id: Attribute) => number;
  has: (id: string) => boolean;
  population: number;
  tier: number;
  quality: (id: Material) => number;
  tool: (effect: string) => number;
  hunt: Life['hunt'];
  fields: number;
};
export type Gate = { test: (c: Context) => boolean } & (
  | { prerequisite: string; level?: number }
  | { prerequisite?: never; hint: string }
);
export type Activity = {
  title: string;
  group: Group;
  benefit?: string;
  modes: Partial<Record<Mode, (c: Context) => Profile>>;
  gate?: Gate[];
  modeGate?: Partial<Record<Mode, Gate[]>>;
  tier?: number;
  visibleFrom?: number;
  reveal?: (c: Context) => boolean;
  effort?: (level: number) => number;
  max?: (tier: number) => number;
  progress?: 'city' | 'site' | 'item' | 'recruitment';
  projectFlow?: boolean;
  output?: Material;
  grantsItem?: string;
  worker?: string;
  capacity?: { kind: 'housing' | 'food'; amount: number };
  opensTier?: number;
  guild?: boolean;
  equipment?: { slot: 'tool' | 'weapon' | 'armor'; effect: string | readonly string[]; amount: number };
};
type Encounter = {
  title: string;
  site?: string;
  hp: number;
  damage: number;
  accuracy: number;
  armor: number;
  lethal: boolean;
  unlock?: string;
  hunt?: boolean;
};
export type Definition = {
  activities: Record<string, Activity>;
  encounters: Record<string, Encounter>;
  workers: Record<string, { title: string; quality: number }>;
  resources: Partial<Record<Material, readonly { id?: string; quality: number }[]>>;
  residents: Record<string, { title: string; gate: Gate[] }>;
  defaults: Partial<Record<Material, string>>;
  guildPopulation: number;
  lifespan: { baseYears: number; bonuses: Record<string, (context: Context) => number> };
  migration: (context: Context) => { arrival: number; death: number; departure: number };
  recoveryFactor: (context: Context) => number;
};
export type Choice = {
  id: string;
  mode: Mode;
  target?: { attribute: Attribute; level: number };
  repeat?: number;
};
export type ProjectOrder = Pick<Choice, 'id' | 'mode' | 'repeat'>;
export type Fighter = { hp: number; max: number; damage: number; accuracy: number; armor: number };
export type Combat = {
  id: string;
  hero: Fighter;
  enemy: Fighter;
  turn: 'hero' | 'enemy';
  rounds: number;
  events: string[];
};
export type Life = {
  log?: { age: number; message: string; project?: string }[];
  number: number;
  age: number;
  modifier: number;
  xp: Record<Attribute, number>;
  owned: string[];
  workers: string[];
  equipped: Partial<Record<'tool' | 'weapon' | 'armor', string>>;
  touched: string[];
  progress: Record<string, number>;
  cooldown: Record<string, number>;
  hunt: { speed: number; recovery: number; effort: number } | null;
  combat: Combat | null;
  recovery: { remaining: number; until: number } | null;
  ended: boolean;
};
export type State = {
  version: typeof saveVersion;
  city: {
    time: number;
    month: number;
    population: number;
    tier: number;
    levels: Record<string, number>;
    progress: Record<string, number>;
    unlocks: string[];
    eligible: Record<string, number>;
    arrivals: number;
    mastery: Record<string, number>;
    guildAllowed: boolean;
    finished: boolean;
  };
  plan?: ProjectOrder[];
  devUnlockQol?: boolean;
  life: Life;
  support: Partial<Record<Material, string>>;
  active: Choice | null;
  notice: string;
};
