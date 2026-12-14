import { Session, scenes, speed } from './session.js';
import { mount } from './phone.js';
import { control, element } from '../../../src/ui/presentation.js';

const layouts = {
  A: ['Top bar', 'Inspect first. Set the goal or add it to the queue.'],
  B: ['Thumb dock', 'A tap picks the goal when idle. Undo it or queue it instead.'],
  C: ['Plan tab', 'Add projects in order. Train and start from Plan.'],
};
const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const dialog = document.querySelector('dialog');
const wide = matchMedia('(min-width: 1000px) and (min-height: 570px)');
let current = Object.hasOwn(layouts, query.get('layout')) ? query.get('layout') : 'A';
let scene = Object.hasOwn(scenes, query.get('scene')) ? query.get('scene') : 'ready';
const phones = new Map();

function chooseScene(id) {
  scene = id;
  for (const { session, view } of phones.values()) {
    session.reset(id);
    view.render();
  }
  highlightScene();
}
function highlightScene() {
  document
    .querySelectorAll('[data-scene]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scene === scene)));
}
function changeLayout(layout) {
  current = layout;
  if (!wide.matches) {
    const { session, view } = phones.values().next().value;
    session.layout = layout;
    session.prior = null;
    if (layout === 'C' && session.goal && session.inspect === session.goal) {
      session.inspect = null;
      session.tab = 'Plan';
    }
    view.render();
  } else {
    $('card-' + current).scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  dialog.close();
}
function menu(session) {
  for (const b of $('layouts').children)
    b.setAttribute('aria-pressed', String(session.layout === b.dataset.choice));
  dialog.showModal();
}
function build() {
  phones.clear();
  $('gallery').replaceChildren();
  for (const [layout, [name, hint]] of Object.entries(layouts)) {
    if (!wide.matches && layout !== current) continue;
    const session = new Session(layout, scene);
    const card = element('article');
    card.id = 'card-' + layout;
    const top = element('div', '', 'caption');
    top.append(element('b', layout), element('h2', name));
    const phone = element('div', '', 'phone');
    phone.setAttribute('aria-label', name);
    card.append(top, phone, element('p', hint, 'hint'));
    $('gallery').append(card);
    const view = mount(phone, session, () => menu(session));
    phones.set(layout, { session, view });
  }
  highlightScene();
}
function resize() {
  const [width, height] = $('size').value.split(',');
  document.documentElement.style.setProperty('--width', width + 'px');
  document.documentElement.style.setProperty('--height', height + 'px');
  for (const { view } of phones.values()) view.render();
}
for (const [id, [name, hint]] of Object.entries(layouts)) {
  const button = control('', () => changeLayout(id), true);
  button.append(element('b', id), element('strong', name), element('span', hint));
  button.dataset.choice = id;
  $('layouts').append(button);
}
for (const [id, name] of Object.entries(scenes)) {
  for (const target of ['scenes', 'presets']) {
    const button = control(
      name,
      () => {
        chooseScene(id);
        dialog.close();
      },
      true,
    );
    button.dataset.scene = id;
    $(target).append(button);
  }
}
$('close').onclick = () => dialog.close();
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
$('size').addEventListener('change', resize);
wide.addEventListener('change', build);
resize();
build();
let previous = performance.now();
setInterval(() => {
  const now = performance.now();
  const seconds = Math.min(0.5, (now - previous) / 1000);
  previous = now;
  if (document.hidden || dialog.open) return;
  for (const { session, view } of phones.values()) {
    if (!session.running || session.paused) continue;
    if (session.tick(seconds * speed)) view.render();
    else view.update();
  }
}, 150);
