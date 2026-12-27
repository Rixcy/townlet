/** Where visitors say what they track, pick a world and leave with a prompt. What the prompt says is what they see. */

import { createTown } from '../src/town.js';
import { defineWorld } from '../src/world.js';
import { $, coloured, copy } from './code.js';
import { days, play } from './days.js';
import { worlds } from './worlds.js';

/** @typedef {import('../src/world.js').WorldInput} WorldInput */

const five = ['ground', 'water', 'wall', 'roof', 'accent'];
/** Fives that go together, in the order above. Each is used as it is: turning the hues makes mud of the water. */
const mixes = [
  ['#a9c77b', '#2a9db0', '#fff3e0', '#e2654a', '#f6b93b'],
  ['#8fae8b', '#35607a', '#f4efe6', '#b5483a', '#e9b44c'],
  ['#f6cfd6', '#7fb9c9', '#fffaf5', '#c9546f', '#f2a65a'],
  ['#b9a7dc', '#4f6fae', '#fbf5ea', '#6b4c9a', '#f4c95d'],
  ['#e8b98a', '#2f7f86', '#fff0dc', '#b5493b', '#5b3f73'],
  ['#d9a441', '#3f6f7d', '#fbeed5', '#a63d2f', '#5f7a3c'],
  ['#bfe3cf', '#5fb3c8', '#fffaf0', '#f08a7b', '#f7c65b'],
  ['#3d4a73', '#1b2344', '#dfe3f5', '#f2a65a', '#7fd1c7'],
  ['#5f8a5b', '#1f5560', '#f1e8d3', '#c98a3a', '#d9573f'],
  ['#ffd9bf', '#6fb7b2', '#fffaf3', '#e8735a', '#3f6c86'],
  ['#5b4596', '#261b52', '#d9cdf5', '#ff6fae', '#56dbe0'],
  ['#d3dc7a', '#2f9c95', '#fffbe8', '#f28c28', '#c8452f'],
  ['#e3edf4', '#5b93bd', '#fffdf8', '#34547a', '#ef7f5f'],
  ['#b3b073', '#47808a', '#f9ecd7', '#c65d3b', '#7d3c4a'],
  ['#e6c3d8', '#55548f', '#fff5f2', '#8e3b6f', '#f0a35e'],
  ['#f0d9a8', '#3fb0c0', '#fffaf0', '#2f6690', '#f26a5b'],
];
/** Colours that a world may have chosen to go with one of the five. When that one changes, Townlet makes them again. @type {Record<string, string[]>} */
const follows = { ground: ['soil', 'sand', 'leaf'], water: ['shallow', 'deep', 'foam', 'haze'], wall: ['beam'], roof: [], accent: ['flower'] };
const subjects = [...Object.values(days).map(({ subject }) => subject), 'deploys', 'pull requests', 'support tickets', 'data jobs'];

const first = (/** @type {string | string[]} */ value) => (Array.isArray(value) ? value[0] : value);
const slug = (/** @type {string} */ name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'ours';

/** Something the way you would write it down. What does not fit on a line gets one for each of its parts. @param {unknown} v @param {string} [indent] @returns {string} */
function asCode(v, indent = '') {
  if (typeof v === 'string') return `'${v.replace(/[\\']/g, '\\$&')}'`;
  if (Array.isArray(v)) return `[${v.map((some) => asCode(some)).join(', ')}]`;
  if (typeof v !== 'object' || v === null) return String(v);
  const parts = Object.entries(v).map(([name, some]) => `${name}: ${asCode(some, `${indent}  `)}`);
  const line = `{ ${parts.join(', ')} }`;
  return line.length < 60 && !line.includes('\n') ? line : `{\n${parts.map((part) => `${indent}  ${part},\n`).join('')}${indent}}`;
}

/** @param {HTMLFormElement} form */
export function maker(form) {
  const field = (/** @type {string} */ name) => /** @type {any} */ (form.elements.namedItem(name));
  const [sheet, said] = [$('.prompt', form), $('[role=status]', form)];

  $('.picks > div', form).innerHTML = Object.entries(worlds).map(([id, { name }]) => `
    <label><input type="radio" name="world" value="${id}" /><img src="worlds/${id}.webp" alt="" width="240" height="160" loading="lazy" /><span>${name}</span></label>`).join('');
  $('.pots > div', form).insertAdjacentHTML('afterbegin', five.map((color) => `<label><input type="color" name="${color}" /><span>${color}</span></label>`).join(''));
  $('datalist', form).innerHTML = subjects.map((subject) => `<option>${subject}</option>`).join('');
  field('world').value = 'cove';

  /** Colours that someone changed. @type {Record<string, string>} */
  let mixed = {};
  const nameOf = () => field('name').value.trim();
  const choice = () => worlds[field('world').value];

  /** What `defineWorld` gets, or nothing when a world comes with Townlet as it is. @returns {WorldInput | undefined} */
  const input = () => {
    const { input: own, world } = choice();
    if (!Object.keys(mixed).length) return own && { ...own, id: slug(nameOf() || own.id) };
    const { air, around, shape } = world;
    /** @type {WorldInput} */
    const base = own ?? { id: '', shape, around, air: air.day === air.night ? air.day : air, day: Object.fromEntries(five.map((color) => [color, world.day[color]])) };
    const day = { ...base.day, ...mixed };
    for (const color of Object.keys(mixed)) for (const other of follows[color]) delete day[other];
    const { night: _, ...rest } = base;
    return { ...rest, id: slug(nameOf()), day };
  };

  // ── The prompt ───────────────────────────────────────────────────────────────────────────────

  /** Every part of the prompt as it stands. The code is the one that starts a line with `createTown`. */
  const prompt = () => {
    const own = input();
    const name = nameOf();
    const subject = field('subject').value.trim() || subjects[0];
    const options = [own ? 'world' : `world: ${field('world').value}`, name && `title: ${asCode(name)}`, field('night').checked && "mode: 'night'", field('flat').checked && "view: '2d'"].filter(Boolean).join(', ');
    return [
      `Build a live town for ${name || 'our tool'} with Townlet: https://github.com/rixcy/townlet. Read its README first.`,
      `Put the town on a page of its own and feed it our ${subject}. Each of them is a place with an id that never changes. Map its status to one of Townlet's states: planning, working, reviewing, waiting, ready, done or failed. List whoever or whatever works on it as its crew. Send changes as they happen over Server-Sent Events, the way examples/serve.js does, and send "gone" when one is over. Add two or three numbers for the board that people would like to watch.`,
      `Make it look like ${choice().like}. ${own ? 'Read docs/worlds.md, and start from this world:' : 'That world comes with Townlet:'}`,
      `${own ? `const world = defineWorld(${asCode(own)});\n` : ''}createTown('#town', { ${options} });`,
      ...(own ? ['Look at the page. Then draw the parts one at a time: ground, hall, landmark, home, worker, signal, tower, works, wagon and roamer. Look at the page after each one, by day and by night, and fix what looks off before you go on.'] : []),
      `You are done when the page follows our ${subject} by itself, and all seven states can be told apart from across the room.`,
    ];
  };

  const update = () => {
    const colors = choice().input?.day ?? choice().world.day;
    for (const color of five) field(color).value = mixed[color] ?? first(colors[color] ?? choice().world.day[color]);
    said.textContent = '';
    sheet.replaceChildren(...prompt().map((part) => {
      const isCode = /^createTown/m.test(part);
      const element = document.createElement(isCode ? 'pre' : 'p');
      element.append(isCode ? coloured(part) : part);
      return element;
    }));
  };

  // ── The preview ──────────────────────────────────────────────────────────────────────────────

  /** @type {ReturnType<typeof createTown> | undefined} */
  let town;
  let stop = () => {};
  let day = days.agents;
  const title = () => nameOf() || 'Your tool';
  const mode = () => (field('night').checked ? 'night' : 'day');
  const world = () => {
    const own = input();
    return own ? defineWorld(own) : choice().world;
  };
  const open = () => {
    stop();
    if (town) town.startOver({ rules: day.rules });
    else town = createTown('#preview', { title: title(), rules: day.rules, world: world(), mode: mode(), view: field('flat').checked ? '2d' : '3d' });
    stop = play(day, town.apply);
  };
  const near = new IntersectionObserver(([{ isIntersecting }]) => {
    if (!isIntersecting) return;
    near.disconnect();
    open();
  }, { rootMargin: '60%' });
  near.observe($('#preview'));

  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let soon;
  /** Dragging through a colour picker says something new with every pixel. The town follows when it rests. */
  const repaint = (wait = 0) => {
    clearTimeout(soon);
    soon = setTimeout(() => town?.setWorld(world()), wait);
  };

  form.addEventListener('input', ({ target }) => {
    const { name, value } = /** @type {HTMLInputElement} */ (target);
    if (five.includes(name)) {
      mixed = { ...mixed, [name]: value };
      repaint(250);
    } else if (name === 'world') {
      mixed = {};
      repaint();
    } else if (name === 'name') town?.setTitle(title());
    else if (name === 'night') town?.setMode(mode());
    else if (name === 'flat') town?.setView(field('flat').checked ? '2d' : '3d');
    else if (name === 'subject') {
      const known = Object.values(days).find(({ subject }) => subject === value.trim());
      if (known && known !== day) {
        day = known;
        if (town) open();
      }
    }
    update();
  });
  form.addEventListener('submit', (event) => event.preventDefault());

  /** The mixes in an order of their own for every visit. Going round it shows them all before one comes back. */
  const order = mixes.map((colors) => ({ colors, at: Math.random() })).sort((a, b) => a.at - b.at);
  let turn = 0;
  $('.pots button', form).addEventListener('click', () => {
    const { colors } = order[turn++ % order.length];
    mixed = Object.fromEntries(five.map((color, i) => [color, colors[i]]));
    repaint();
    update();
  });
  $('#copy').addEventListener('click', async () => {
    const done = await copy(prompt().join('\n\n'));
    said.textContent = done ? 'Copied. Paste it to your agent.' : 'The browser did not allow it. Select the text and copy it by hand.';
  });

  update();
}
