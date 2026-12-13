const { routes, trials, founders } = window.progression;
const $ = (id) => document.getElementById(id);
const descriptions = {
  Explorer:
    'Scouts early, hires help, alternates farms and housing, tries side projects and waits for the market before taking on the Hill guard.',
  Builder: 'Trains modestly, skips optional discoveries and usually builds one level at a time.',
  Focused:
    'Invests in early training, takes the Hill guard early, uses repeat goals and skips most side projects.',
};
const filters = {
  action: [
    'First use of each activity and method, fight, item equipped or default chosen. Includes first pin, goal types, stop and succession.',
    (e) =>
      ['Start', 'Equip', 'Default', 'Fight', 'Pin'].includes(e.kind) ||
      (e.kind === 'First' && ['stop', 'target', 'train', 'repeat', 'successor'].includes(e.id)),
  ],
  open: [
    'First time each visible method or encounter can run. Starting choices appear together at zero.',
    (e) => ['Open', 'Encounter'].includes(e.kind),
  ],
  result: [
    'First completions, stat gains, arrivals, victories, life events and stage changes.',
    (e) =>
      ['Project', 'Stat', 'Resident', 'Finish', 'Win', 'Region'].includes(e.kind) ||
      (e.kind === 'First' &&
        ['death', 'carry', 'growth', 'defeat', 'approval', 'guild', 'recovery', 'healed'].includes(e.id)),
  ],
  control: ['First goal controls earned through practice for each activity.', (e) => e.kind === 'Control'],
  build: [
    'Every completed project level, including discoveries, in order.',
    (e) => ['Project', 'Upgrade'].includes(e.kind),
  ],
  unused: [
    'Available on this route, never started directly. Automatic support can still use a job.',
    (e) => e.unused,
  ],
  all: [
    'All recorded milestones, including locks, first support work, records, upgrades and life boundaries.',
    () => true,
  ],
};
const clock = (n) =>
  [Math.floor(Math.round(n) / 3600), Math.floor(Math.round(n) / 60) % 60, Math.round(n) % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
function node(tag, text) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  return el;
}
let events = [];
function overview() {
  const r = routes[$('route').selectedIndex];
  const delay = Number($('delay').value);
  const total = r.time + delay * r.commands;
  events = r.events.map(([time, commands, life, age, pop, stage, kind, id, name]) => ({
    time: time + commands * delay,
    life,
    age,
    pop,
    stage,
    kind,
    id,
    name,
  }));
  const used = new Set(events.filter((e) => e.kind === 'Start' || e.kind === 'Fight').map((e) => e.id));
  for (const e of events) e.unused = filters.open[1](e) && !used.has(e.id);
  $('strategy').textContent = descriptions[r.strategy] + ' Seed ' + r.seed + '.';
  $('summary').replaceChildren();
  for (const [name, value] of [
    ['To guild', clock(total)],
    ['Lives', r.life],
    ['Commands', r.commands],
  ]) {
    const item = node('div');
    item.append(node('strong', value), node('small', name));
    $('summary').append(item);
  }
  $('chart').replaceChildren();
  $('gaps').replaceChildren();
  function track(title, color) {
    const row = node('div'),
      band = node('div');
    row.className = 'track';
    band.className = 'band';
    band.style.color = color;
    row.append(node('span', title), band);
    $('chart').append(row);
    return band;
  }
  const bar = track('Stages', '#19392f');
  const phases = r.phases.map((p) => ({ ...p, time: p.time + delay * p.commands }));
  phases.slice(0, -1).forEach(({ name, time }, i) => {
    const width = ((phases[i + 1].time - time) * 100) / total;
    const cell = node('span', width >= 18 ? name : name[0]);
    cell.style.width = width + '%';
    cell.title = name + ' · ' + clock(time);
    bar.append(cell);
  });
  for (const [key, label, color] of [
    ['open', 'Options', '#095c58'],
    ['action', 'Actions', '#804c9d'],
    ['build', 'Projects', '#ad5110'],
  ]) {
    const band = track(label, color);
    const series = events.filter(filters[key][1]);
    let gap = 0,
      from,
      to;
    series.forEach((e, i) => {
      const tick = node('i');
      tick.style.left = 'clamp(0px,' + (100 * e.time) / total + '%,100% - 2px)';
      tick.title = clock(e.time) + ' · ' + e.name;
      band.append(tick);
      if (i && e.time - series[i - 1].time > gap) {
        from = series[i - 1];
        to = e;
        gap = to.time - from.time;
      }
    });
    if (key !== 'build' && from) {
      const line = node('p');
      line.append(
        node('b', clock(gap)),
        ' between ' +
          (key === 'action' ? 'first actions' : 'new options') +
          ' · ' +
          from.name +
          ' → ' +
          to.name,
      );
      $('gaps').append(line);
    }
  }
  const axis = node('div');
  axis.className = 'axis';
  axis.append(node('span', 'Start'), node('span', clock(total / 2)), node('span', clock(total)));
  $('chart').append(axis);
  ledger();
}
function ledger() {
  const [description, filter] = filters[$('type').value];
  $('description').textContent = description;
  const stage = $('stage').value,
    query = $('search').value.toLowerCase().trim();
  const matches = events.filter(
    (e) =>
      filter(e) &&
      (!stage || e.stage === stage) &&
      (e.kind + ' ' + e.name + ' Life ' + e.life + ' ' + e.stage).toLowerCase().includes(query),
  );
  $('count').textContent = matches.length + ' events · hh:mm:ss';
  const rows = matches.map((e, i) => {
    const row = node('tr'),
      entry = node('td', e.name);
    entry.append(
      node('small', e.kind + ' · ' + e.pop.toLocaleString('en-US') + ' people'),
      node('small', e.stage + ' · age ' + e.age),
    );
    row.append(
      node('td', clock(e.time)),
      node('td', i ? clock(e.time - matches[i - 1].time) : '—'),
      node('td', e.life),
      entry,
    );
    return row;
  });
  $('events').replaceChildren(...rows);
}
function comparisons() {
  const target = $('cohorts');
  target.append(
    node('h3', 'Guild times at 1×'),
    node('p', 'Median and range for 11 seeds with no thinking time.'),
  );
  for (const { strategy, runs } of routes) {
    const p = node('p');
    p.append(
      node('b', strategy + ' · ' + clock(runs[Math.floor(runs.length / 2)][1])),
      node('small', clock(runs[0][1]) + ' to ' + clock(runs.at(-1)[1])),
    );
    target.append(p);
  }
  target.append(
    node('h3', 'Explorer experiments'),
    node('p', 'Median time saved to guild on matched seeds. The playtest keeps the original costs.'),
  );
  const explorer = routes.find((r) => r.strategy === 'Explorer');
  const times = new Map(explorer.runs.map(([seed, time]) => [seed, time]));
  for (const { label, runs } of trials) {
    const changes = runs.map(([seed, time]) => times.get(seed) - time).sort((a, b) => a - b);
    const delta = changes[Math.floor(changes.length / 2)];
    target.append(node('p', label + ' · ' + clock(Math.abs(delta)) + (delta < 0 ? ' slower' : ' faster')));
  }
  target.append(node('h3', 'First-life successes'));
  for (const { label, count, finished, time } of founders) {
    const p = node('p', label);
    p.append(
      node(
        'small',
        finished + '/' + count + ' finished' + (time != null ? ' · ' + clock(time) + ' on success' : ''),
      ),
    );
    target.append(p);
  }
}
comparisons();
for (const r of routes) $('route').add(new Option(r.strategy));
for (const p of routes[0].phases.slice(0, -1)) $('stage').add(new Option(p.name));
for (const id of ['route', 'delay']) $(id).addEventListener('change', overview);
for (const id of ['type', 'stage', 'search']) $(id).addEventListener('input', ledger);
overview();
