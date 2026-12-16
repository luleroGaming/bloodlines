// Each phone runs a disposable world. No storage, clock or game bootstrap imports.
import { village as game } from '../../../content/village.js';
import { newWorld, stopActivity, threshold, beginLife } from '../../../src/game/state.js';
import { actionOptions, activityChoice } from '../../../src/game/targets.js';
import { start, startReason } from '../../../src/game/commands.js';
import { advance } from '../../../src/game/simulation.js';
import { availableModes, visibleActivity } from '../../../src/game/eligibility.js';
import { activeProgress } from '../../../src/game/planning.js';
import { prepare, projectQueue } from './forecast.js';
import { quote } from '../../../src/game/production.js';

const random = () => 0.25;
export const speed = 6;
export const scenes = {
  ready: 'Ready',
  empty: 'No goal',
  train: 'Training',
  short: 'Fits life',
  beyond: 'Long queue',
  map: 'Map',
  build: 'Building',
  queue: 'Queue',
  long: 'Long names',
};

export class Session {
  constructor(layout, scene) {
    this.layout = layout;
    this.reset(scene);
  }

  reset(scene) {
    const s = (this.state = newWorld(game, random));
    s.life.number = 5;
    s.city.population = 10;
    Object.assign(s.city.levels, { home: 2, 'spring.site': 1, clearing: 1 });
    Object.assign(s.life.xp, { STR: threshold(5), DEX: threshold(4), END: threshold(3) });
    this.tab = 'Village';
    this.adding = false;
    this.inspect = null;
    this.method = 'F';
    this.loop = false;
    this.paused = false;
    this.prior = null;
    this.guided = false;
    this.setPlan(scene === 'empty' ? [] : ['home', 'spring', 'farm.village']);
    if (scene === 'short' || scene === 'beyond') {
      if (scene === 'short') this.setPlan(['home']);
      this.tab = 'Actions';
      this.inspect = 'train.dex';
    }
    if (scene === 'map') {
      this.tab = 'Explore';
      s.city.levels['farm.village'] = 1;
      this.setPlan(['forest.deep', 'workshop']);
    }
    if (scene === 'long') {
      s.city.levels.bench = 1;
      s.city.levels['housing.village'] = 11;
      s.city.levels['farm.village'] = 11;
      s.city.population = 21;
      this.setPlan(['housing.village', ...this.next]);
    }
    this.refresh();
    if (scene === 'ready' || scene === 'long') {
      if (this.layout === 'C') this.tab = 'Plan';
      else this.inspect = this.goal;
    }
    if (scene === 'queue') this.tab = 'Plan';
    if (scene === 'build' || scene === 'train') {
      if (scene === 'train') {
        this.train();
        this.tab = 'Actions';
      } else this.play(this.work);
      this.tick(activeProgress(game, s).months * 0.38);
      this.paused = true;
    }
  }

  refresh() {
    const order = this.state.plan?.[0];
    this.work = order && !startReason(game, this.state, order)
      ? { ...order, months: quote(game, this.state, order.id, order.mode).months }
      : undefined;
    if (this.work) this.work.months = projectQueue(this.state, [this.goal]).months ?? this.work.months;
    const { baseline, drill } = prepare(this.state, this.plan);
    this.baseline = baseline;
    this.drill = drill;
  }

  mode(id) {
    const modes = availableModes(game, this.state, id);
    if (game.activities[id].worker && modes.includes(this.method)) return this.method;
    return modes[0] ?? Object.keys(game.activities[id].modes)[0];
  }
  get goal() {
    return this.state.plan?.[0]?.id;
  }
  get running() {
    return !!this.state.active;
  }
  get progress() {
    return activeProgress(game, this.state);
  }
  get plan() {
    return (this.state.plan ?? []).map(({ id }) => id);
  }

  get next() {
    return this.plan.slice(1);
  }

  setPlan(list) {
    this.state.plan = list.map((id) => ({ id, mode: this.mode(id) }));
    this.prior = null;
    this.refresh();
  }
  choose(id, canPlan) {
    this.prior = null;
    this.inspect = id;
    this.method = 'F';
    if (this.layout === 'B' && !this.adding && canPlan && !this.running && this.goal !== id) {
      const prior = this.plan;
      // Picking a queued project swaps it with the old goal, keeping both.
      this.setPlan([id, ...this.next.map((key) => (key === id ? this.goal : key))]);
      this.prior = prior;
    }
  }
  undo(queue) {
    const previous = this.prior;
    this.setPlan(queue ? [...previous, this.inspect] : previous);
    this.inspect = null;
  }
  enqueue(id) {
    if (!this.plan.includes(id)) this.setPlan([...this.plan, id]);
    this.adding = false;
  }
  move(index, offset) {
    const list = this.plan;
    const dest = index + offset;
    if (dest < 0 || dest >= list.length || (this.running && Math.min(index, dest) === 0)) return;
    [list[index], list[dest]] = [list[dest], list[index]];
    this.setPlan(list);
  }
  remove(id) {
    if (this.running && id === this.goal) return;
    this.setPlan(this.plan.filter((key) => key !== id));
  }
  play(choice, guided = false) {
    if (!choice || this.running) return;
    if (start(game, this.state, choice.id, choice.mode, choice.target ? { target: choice.target } : {})) {
      this.prior = null;
      this.guided = guided;
      this.paused = false;
    }
  }
  train() {
    this.play(this.drill?.choice, true);
  }
  drillChoice(id) {
    const attribute = actionOptions(game, this.state, id, 'P').targets[0];
    return activityChoice(game, this.state, id, 'P', attribute);
  }
  stop() {
    stopActivity(this.state);
    this.paused = false;
    this.guided = false;
    this.refresh();
  }
  tick(months) {
    if (!this.running || this.paused) return false;
    advance(game, this.state, months, random);
    if (this.running) return false;
    if (this.state.life.ended) {
      beginLife(game, this.state, random);
      this.guided = false;
      this.inspect = null;
    }
    this.refresh();
    if (this.inspect && !visibleActivity(game, this.state, this.inspect)) this.inspect = null;
    if (this.guided && this.loop && this.drill) this.train();
    else this.guided = false;
    return true;
  }
}
