import { initialTown } from '../../dist/content/progression.js';
import { projectTitle, stages } from '../../dist/content/names.js';
import { attributes } from '../../dist/src/game/model.js';
import { attributeLevel, context } from '../../dist/src/game/state.js';
import { availableModes, visibleActivity } from '../../dist/src/game/eligibility.js';
import { encounterStatus } from '../../dist/src/game/combat.js';
import { quote } from '../../dist/src/game/production.js';
import { actionOptions } from '../../dist/src/game/targets.js';

const label = (d, id, mode) => {
  const a = d.activities[id];
  if (a.worker) return a.title + (mode === 'P' ? ' (persuade)' : ' (pay)');
  return a.title;
};

// Record once per distinct event, keeping every building level and life boundary separate.
export function createTimeline(d, s, seconds, commands) {
  const events = [],
    seen = new Set(),
    pending = new Set(Object.keys(d.activities));
  let lastCheck = '',
    unlocks = 0,
    lastTier = 0,
    previousLife = 0;
  function mark(kind, id, name) {
    const key = kind + '|' + id;
    if (seen.has(key)) return;
    seen.add(key);
    events.push({
      time: seconds(),
      commands: commands(),
      life: s.life.number,
      age: s.life.age / 12,
      pop: s.city.population,
      region: stages[s.city.tier],
      kind,
      id,
      name,
    });
  }
  function discover() {
    const c = context(d, s);
    for (const id of pending) {
      const a = d.activities[id];
      if (!visibleActivity(d, s, id, c)) continue;
      const modes = availableModes(d, s, id, c);
      if (!modes.length) mark('Locked', id, a.title);
      for (const mode of modes) {
        const key = id + ':' + mode;
        if (seen.has('Open|' + key) || quote(d, s, id, mode).reason) continue;
        mark('Open', key, label(d, id, mode));
      }
      if (Object.keys(a.modes).every((mode) => seen.has('Open|' + id + ':' + mode))) pending.delete(id);
    }
    for (const [id, battle] of Object.entries(d.encounters)) {
      if (encounterStatus(d, s, id)?.available) mark('Encounter', id, battle.title);
    }
  }
  function observe() {
    if (previousLife !== s.life.number) {
      previousLife = s.life.number;
      mark('Life', String(previousLife), 'Life ' + previousLife + ' starts');
    }
    for (const [id, n] of Object.entries(s.city.levels)) {
      if (!n || seen.has('Upgrade|' + id + ':' + n) || seen.has('Project|' + id + ':' + n)) continue;
      mark(n === 1 ? 'Project' : 'Upgrade', id + ':' + n, projectTitle(d.activities[id], n));
    }
    if (s.city.tier !== lastTier) {
      lastTier = s.city.tier;
      mark('Region', String(lastTier), stages[lastTier]);
    }
    while (unlocks < s.city.unlocks.length) {
      const id = s.city.unlocks[unlocks++];
      if (d.residents[id]) mark('Resident', id, d.residents[id].title);
    }
    if (s.city.population > initialTown.population) mark('First', 'growth', 'First population above start');
    if (s.city.guildAllowed) mark('First', 'approval', 'Guild approval');
    if (s.city.finished) mark('First', 'guild', 'Guild founded');
    const levels = attributes.map((a) => attributeLevel(s.life.xp[a]));
    levels.forEach((level, i) => {
      if (level > 1)
        mark(level === 2 ? 'Stat' : 'Record', attributes[i] + level, attributes[i] + ' ' + level);
    });
    if (s.life.ended) {
      mark('First', 'death', 'First death');
      mark('Death', String(s.life.number), s.notice);
      if (Object.values(s.city.progress).some((n) => n > 0))
        mark('First', 'carry', 'Unfinished construction retained');
      return;
    }
    if (s.city.finished || s.life.combat || s.life.recovery) return;
    // Changes that can affect gates between commands, including population and new residents.
    const check = [previousLife, unlocks, levels.join(','), s.city.population, events.length].join('/');
    if (check !== lastCheck) {
      discover();
      lastCheck = check;
    }
    for (const [id] of Object.entries(s.city.mastery)) {
      const a = d.activities[id];
      if ((a.effort && !a.max) || seen.has('Control|' + id + ':custom')) continue;
      const mode = availableModes(d, s, id)[0];
      if (!mode) continue;
      const opts = actionOptions(d, s, id, mode);
      if (opts.targets.length && !opts.training)
        mark('Control', id + ':next', a.title + ' · next stat level');
      if (opts.repeat || (opts.custom && opts.targets.length))
        mark('Control', id + ':custom', a.title + (opts.repeat ? ' · repeat to level' : ' · target level'));
    }
  }
  function start(id, mode, options) {
    mark('Start', id + ':' + mode, label(d, id, mode));
    if (options.repeat) mark('First', 'repeat', 'Set a repeat goal');
    if (options.target) {
      const next = attributeLevel(s.life.xp[options.target.attribute]) + 1;
      const custom = options.target.level > next;
      mark('First', custom ? 'target' : 'train', custom ? 'Set a multi-level goal' : 'Train one level');
    }
    const plan = quote(d, s, id, mode);
    for (const part of plan.parts.slice(1)) mark('Support', part.id, d.activities[part.id].title);
  }
  function finish(id, mode) {
    const a = d.activities[id];
    if (a.worker || a.grantsItem || a.equipment || a.group === 'training')
      mark('Finish', id + ':' + mode, label(d, id, mode));
  }
  return { events, observe, start, finish, mark };
}
