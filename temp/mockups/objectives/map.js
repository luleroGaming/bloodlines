import { village as game } from '../../../content/village.js';
import { viewActions } from '../../../src/game/planning.js';
import { element } from '../../../src/ui/presentation.js';

// A sketch of the village area. Connections describe access, never a travel cost.
const sites = [
  ['spring.site', 18, 21, 'spring'],
  ['orchard.site', 19, 83, 'orchard'],
  ['clearing', 80, 45, 'trail'],
  ['forest.deep', 80, 13],
  ['quarry', 80, 84],
];
const ink = `<svg viewBox="0 0 300 260" preserveAspectRatio="none" aria-hidden="true">
 <defs>
   <g id="fir" stroke="#688875" stroke-width="1.3" stroke-linejoin="round" fill="#bfd0ab"><path d="M0 4v-10 M-5 0l5-12L5 0Z"/></g>
 </defs>
 <path fill="#dbe4c4" d="M160 0h140v132q-14 3-27-19t-39-21-26-27-48-65Z"/>
 <g fill="none" stroke="#c3b991" opacity=".65">
  <path d="M0 99q35 16 42 46t-42 56 M0 110q71 49 0 80 M0 126q44 31 0 52 M194 260q-3-39 21-60t85-28 M203 260q-3-75 97-78 M220 260q-15-52 80-69 M147 0q25 63 65 84t88 74 M163 0q30 64 68 78t69 60"/>
 </g>
 <path d="M-5 33Q66 32 72 91T111 167Q144 182 117 210T145 268" stroke="#8bbbbb" fill="none" stroke-width="8"/>
 <path d="M-5 33Q66 32 72 91T111 167Q144 182 117 210T145 268" stroke="#c4e7df" fill="none" stroke-width="4"/>
 <g stroke="#928160" stroke-width="1.5" fill="#d7cba8"><path d="M242 186l17-26 18 26M264 186l10-17 13 17M5 159l15-24 14 24"/></g>
 <g fill="#724d29"><path d="M112 175l10-12 9 7-11 13Z"/></g>
 <g class="roads" fill="none" stroke="#916942" stroke-width="2.5" stroke-dasharray="3 6" stroke-linecap="round"></g>
 <g>${[
   [174, 22],
   [188, 31],
   [202, 75],
   [216, 81],
   [228, 72],
   [249, 79],
   [273, 65],
   [290, 87],
   [176, 56],
   [279, 25],
   [141, 246],
   [21, 251],
   [37, 180],
   [53, 174],
   [61, 186],
   [156, 210],
   [268, 92],
 ]
   .map(([x, y]) => `<use href="#fir" x="${x}" y="${y}"/>`)
   .join('')}</g>
</svg>`;

export function villageMap(session, button, goHome) {
  const area = element('div', '', 'route-map');
  area.innerHTML = ink.replaceAll('fir', 'fir-' + session.layout);
  const options = new Map(viewActions(game, session.state).map((row) => [row.id, row]));
  function place(node, x, y) {
    node.style.left = x + '%';
    node.style.top = y + '%';
    area.append(node);
  }
  place(button('Village', goHome, 'map-node hub'), 50, 55);
  for (const [id, x, y, follow] of sites) {
    const found = !!session.state.city.levels[id];
    if (!found && !options.has(id)) continue;
    const route = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const [ox, oy] = id === 'forest.deep' ? [240, 117] : [150, 143];
    route.setAttribute('d', `M${ox} ${oy} L${x * 3} ${y * 2.6}`);
    if (found) route.setAttribute('stroke-dasharray', 'none');
    area.querySelector('.roads').append(route);
    const target = found && options.has(follow) ? follow : id;
    const row = options.get(target);
    const label = game.activities[id].title;
    const node = button(label, () => session.choose(target, !row?.reason), 'map-node');
    node.dataset.id = target;
    if (found) {
      node.prepend('✓ ');
      node.classList.add('found');
      if (target !== id) node.title = game.activities[target].title;
    }
    if (!row) node.disabled = true;
    if (row?.reason) node.classList.add('locked');
    if (target === session.goal) node.classList.add('chosen');
    if (target === session.inspect) node.classList.add('selected');
    const next = session.next.indexOf(target);
    if (next >= 0) node.append(element('b', '#' + (next + 2), 'position'));
    place(node, x, y);
  }
  return area;
}
