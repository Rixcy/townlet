/** Where visitors write a word, pick a world and leave with a prompt. What the prompt says is what they made. */

import { tweak } from '../src/color.js';
import { defineWorld } from '../src/world.js';
import { coloured, copy } from './code.js';
import { canBuild } from './letters.js';
import { Camera, Cast } from './show.js';
import { lettered, worlds } from './worlds.js';

/** @typedef {import('./show.js').Scene} Scene */
/** @typedef {import('./show.js').Layer} Layer */
/** @typedef {import('./show.js').Area} Area */
/** @typedef {import('../src/world.js').WorldInput} WorldInput */

const MOST = 10;
/** Stands there until someone writes something else. */
const PLACEHOLDER = 'YOURS';
const five = ['ground', 'water', 'wall', 'roof', 'accent'];
/** Fives that go together, and how far around the colour wheel the dice may turn them. Dark ones stay clear of mud. @type {[number, ...string[]][]} */
const dice = [
  [360, '#ffd1e3', '#8fd8ff', '#fff6ec', '#ff6fa3', '#7ccfff'],
  [360, '#93c45c', '#2f8fb4', '#fbf1dc', '#e2694a', '#ffc93c'],
  [360, '#e9b872', '#3c7f8c', '#fff1da', '#8f4fa8', '#f0563c'],
  [80, '#7a68b8', '#3a3480', '#d9d0f7', '#ff5fae', '#4fe3e0'],
  [360, '#d8d3ee', '#4d5fc0', '#ffffff', '#ff8a4c', '#ffd23f'],
];
/** Colours that a world may have chosen to go with one of the five. When that one changes, Townlet makes them again. @type {Record<string, string[]>} */
const follows = { ground: ['soil', 'sand', 'leaf'], water: ['shallow', 'deep', 'foam', 'haze'], wall: ['beam'], roof: [], accent: ['flower'] };
/** The letter that is being written has a crane. The others have come further. */
const states = ['ready', 'done', 'reviewing', 'ready', 'done', 'ready', 'reviewing', 'done', 'ready', 'done'];
const crews = [['Ada', 'Lin'], ['Max', 'Noor', 'Sol'], ['Kit', 'Ivy'], ['Bo', 'Remy', 'Uma'], ['Theo', 'Pia']];
const subjects = ['deploys', 'coding agents', 'pull requests', 'orders', 'support tickets', 'servers', 'data jobs'];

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

/**
 * @param {HTMLFormElement} form
 * @param {object} page
 * @param {() => boolean} page.still
 * @param {(world: import('../src/world.js').World, night: boolean) => string} page.onWorld gives the words the colours of a world, and says what the mist behind them is made of
 */
export function maker(form, { onWorld, still }) {
  let [name, choice, night] = ['', 'candy', false];
  /** Colours that someone changed. @type {Record<string, string>} */
  let mixed = {};

  /** @type {Cast | undefined} */
  let cast;
  /** @type {Scene | undefined} */
  let scene;
  /** A world that is on its way in, from a spot on the screen. @type {{ scene: Scene, from: [number, number], share: number } | undefined} */
  let next;
  let each = MOST;
  let writing = false;
  /** Letters that still get their fireworks, and when. @type {{ id: string, wait: number }[]} */
  let party = [];
  const camera = new Camera();
  const ids = Array.from({ length: MOST }, (_, i) => `m${i}`);

  // ── What was picked ──────────────────────────────────────────────────────────────────────────

  /** What `defineWorld` gets, or nothing when a world comes with Townlet as it is. @returns {WorldInput | undefined} */
  const input = () => {
    const { input: own, world } = worlds[choice];
    if (!Object.keys(mixed).length) return own && { ...own, id: slug(name || choice) };
    const { air, around, shape } = world;
    /** @type {WorldInput} */
    const base = own ?? { id: '', shape, around, air: air.day === air.night ? air.day : air, day: Object.fromEntries(five.map((color) => [color, world.day[color]])) };
    const day = { ...base.day, ...mixed };
    for (const color of Object.keys(mixed)) for (const other of follows[color]) delete day[other];
    const { night: _, ...rest } = base;
    return { ...rest, id: slug(name || 'ours'), day };
  };
  const world = () => {
    const own = input();
    return lettered(own ? defineWorld(own) : worlds[choice].world);
  };
  const sign = () => [...name.toUpperCase()].filter(canBuild).slice(0, MOST).join('') || PLACEHOLDER;

  // ── The word ─────────────────────────────────────────────────────────────────────────────────

  /** What stands there now. */
  let shown = '';
  const write = (/** @type {'grow' | 'settled'} */ how = 'grow') => {
    if (!cast) return;
    const word = sign();
    // The land for the next letter is there before anyone writes it.
    if (writing && word.length < MOST) for (const some of cast.scenes) some.layout.rise(ids[word.length]);
    for (let i = 0; i < Math.max(word.length, shown.length); i++) {
      if (!word[i]) cast.tell({ type: 'gone', id: ids[i] }, how);
      else {
        const last = writing && i === word.length - 1;
        cast.tell({ type: 'place', id: ids[i], name: word[i], state: last ? 'working' : states[i], progress: 1, crew: crews[i % crews.length] }, how);
      }
    }
    shown = word;
    point();
  };

  /** Puts the marker where the next letter goes. */
  const point = () => {
    for (const some of cast?.scenes ?? []) {
      if (!some.ready) continue;
      const home = some.layout.homes[ids[sign().length]];
      some.caret.group.visible = writing && home !== undefined;
      if (home) some.caret.group.position.set(home.x, 0, home.z);
    }
  };

  // ── The stage ────────────────────────────────────────────────────────────────────────────────

  /** Gives the page the colours of the world in the picture. @param {Scene} [some] */
  const dress = (some) => {
    const mist = onWorld(world(), night);
    some?.frame.classList.add('above');
    some?.frame.style.setProperty('--mist', mist);
  };

  const open = (/** @type {number} */ wide) => {
    each = wide;
    cast = new Cast(ids, each, true);
    shown = '';
    write('settled');
    scene = cast.open(world());
    dress(scene);
    return scene;
  };

  const close = () => {
    for (const some of cast?.scenes ?? []) cast?.close(some);
    cast = scene = next = undefined;
  };

  /** Lets another world in. @param {[number, number]} from */
  const enter = (from) => {
    if (!cast || !scene) return dress();
    // Whoever picks another one before this one is in does not have to wait for it.
    if (next?.share) {
      cast.close(scene);
      scene = next.scene;
    } else if (next) cast.close(next.scene);
    next = { scene: cast.open(world()), from, share: 0 };
  };

  /**
   * @param {number} dt @param {number} now @param {{ width: number, height: number }} size @param {Area} area where the word goes
   * @returns {Layer[]}
   */
  const layers = (dt, now, { width, height }, area) => {
    if (!cast || !scene) return [];
    party = party.filter((turn) => {
      turn.wait -= dt;
      if (turn.wait > 0) return true;
      cast?.cheer(turn.id);
      return false;
    });
    const word = ids.slice(0, sign().length + (writing && sign().length < MOST ? 1 : 0));
    const aspect = width / height;
    const shot = cast.frame(word, area, aspect, { turn: Math.sin(now / 9) * 0.06 });
    // A single letter would be larger than life.
    if (shot.size < 12) {
      const by = 12 - shot.size;
      Object.assign(shot, { size: 12, across: shot.across - (area[0] + area[2] - 1) * by * aspect, near: shot.near + ((1 - area[1] - area[3]) * by) / Math.sin(0.72) });
    }
    const layer = { camera, shot, night: night ? 1 : 0 };
    /** @type {Layer[]} */
    const all = [{ ...layer, scene }];
    if (!next) return all;
    if (!next.scene.ready) {
      next.scene.prepare(still());
      if (!next.scene.ready) return all;
      point();
      dress(next.scene);
    }
    next.share = still() ? 1 : Math.min(1, next.share + dt / 0.95);
    if (next.share === 1) {
      cast.close(scene);
      scene = next.scene;
      next = undefined;
      return [{ ...layer, scene }];
    }
    // It spreads from where it was picked until it covers the farthest corner.
    const [x, y] = next.from;
    const far = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
    const eased = next.share * next.share * (3 - 2 * next.share);
    return [...all, { ...layer, scene: next.scene, clip: `circle(${(eased * far).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)` }];
  };

  // ── The desk ─────────────────────────────────────────────────────────────────────────────────

  const find = (/** @type {string} */ what) => /** @type {any} */ (form.querySelector(what));
  const [picks, pots, sheet, said] = [find('.picks > div'), find('.pots > div'), find('.prompt'), find('.letter [role=status]')];
  const middle = (/** @type {Element} */ element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return /** @type {[number, number]} */ ([left + width / 2, top + height / 2]);
  };

  picks.innerHTML = Object.entries(worlds).map(([id, { name: called }]) => `
    <label><input type="radio" name="world" value="${id}" /><img src="worlds/${id}.webp" alt="" width="216" height="160" loading="lazy" /><span>${called}</span></label>`).join('');
  pots.innerHTML = `${five.map((color) => `<label><input type="color" name="${color}" />${color}</label>`).join('')}
    <button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5.5" />${[[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" />`).join('')}</svg>shuffle</button>`;
  sheet.innerHTML = `
    <p>Build a living town for <input name="name-too" aria-label="Your tool" placeholder="our tool" maxlength="24" autocomplete="off" spellcheck="false" /> with Townlet: https://github.com/rixcy/townlet. Read its README first.</p>
    <p>Put the town on a page of its own and feed it our <span class="whole"><input name="subject" aria-label="What the town shows" value="${subjects[0]}" maxlength="40" list="subjects" autocomplete="off" />.</span> Each of them is a place with an id that never changes. Map its status to one of Townlet's states: planning, working, reviewing, waiting, ready, done or failed. List whoever or whatever works on it as its crew. Send changes as they happen over Server-Sent Events, the way examples/serve.js does, and send "gone" when one is over. Add two or three numbers for the board that people would like to watch.</p>
    <p>Make it look like <span class="whole"><select name="world-too" aria-label="World">${Object.entries(worlds).map(([id, { like }]) => `<option value="${id}">${like}</option>`).join('')}</select>.</span> <span data-world></span></p>
    <pre data-code></pre>
    <p data-draw></p>
    <label class="letters-too"><input type="checkbox" name="letters" checked /><span>Give every building the shape of its first letter. \`lettered\` in site/worlds.js does that for any world.</span></label>
    <p>You are done when the page follows our <span data-subject></span> by itself, and all seven states can be told apart from across the room.</p>
    <datalist id="subjects">${subjects.map((subject) => `<option>${subject}</option>`).join('')}</datalist>`;

  /** Writes down what was picked, everywhere it is mentioned. */
  const update = () => {
    const own = input();
    const colors = worlds[choice].input?.day ?? worlds[choice].world.day;
    for (const color of five) form[color].value = mixed[color] ?? first(colors[color] ?? worlds[choice].world.day[color]);
    form.world.value = form['world-too'].value = choice;
    for (const field of [form.elements.namedItem('name'), form['name-too']]) if (field.value !== name) field.value = name;
    const letters = form.letters.checked;
    const options = [own ? 'world' : `world: ${choice}`, name && `title: ${asCode(name)}`, night && "mode: 'night'"].filter(Boolean).join(', ');
    find('[data-world]').textContent = own ? 'Read docs/worlds.md, and start from this world:' : 'That world comes with Townlet:';
    find('[data-code]').replaceChildren(coloured(`${own ? `const world = defineWorld(${asCode(own)});\n` : ''}createTown('#town', { ${options} });`));
    find('[data-draw]').textContent = own ? `Look at the page. Then draw the parts one at a time: ground, ${letters ? '' : 'hall, '}landmark, home, worker, ${letters ? '' : 'signal, tower, works, '}wagon and roamer. Look at the page after each one, by day and by night, and fix what looks off before you go on.` : '';
    find('[data-draw]').hidden = !own;
    find('[data-subject]').textContent = form.subject.value.trim() || subjects[0];
  };

  /** What it says there, with whatever is filled in. @param {Node} node @returns {string} */
  const read = (node) => {
    if (node instanceof HTMLSelectElement) return node.selectedOptions[0].text;
    if (node instanceof HTMLInputElement) return node.type === 'checkbox' ? '' : node.value.trim() || node.placeholder || subjects[0];
    return node.hasChildNodes() ? [...node.childNodes].map(read).join('') : node.textContent ?? '';
  };
  /** The prompt as it stands there, without what was crossed out. */
  const text = () => [...sheet.children]
    .filter((part) => !part.hidden && part.localName !== 'datalist' && !(part.localName === 'label' && !form.letters.checked))
    .map((part) => (part.localName === 'pre' ? read(part) : read(part).replace(/\s+/g, ' ').trim())).join('\n\n');

  /** Paints the world in other colours. @param {Record<string, string>} colors @param {Element} from what was pressed for it */
  const paint = (colors, from) => {
    // The first new colour turns a world that was drawn by hand into one of your own. After that it is only paint.
    const drawn = !worlds[choice].input && !Object.keys(mixed).length;
    mixed = { ...mixed, ...colors };
    if (drawn) return enter(middle(from));
    for (const some of cast?.scenes ?? []) some.wear(world());
    dress(scene);
  };
  let last = 0;
  find('.pots button').addEventListener('click', (/** @type {MouseEvent} */ { currentTarget }) => {
    const button = /** @type {HTMLElement} */ (currentTarget);
    last = (last + 1 + Math.floor(Math.random() * (dice.length - 1))) % dice.length;
    const [swing, ...colors] = dice[last];
    const hue = (Math.random() - 0.5) * swing;
    paint(Object.fromEntries(five.map((color, i) => [color, tweak(colors[i], { hue })])), button);
    if (!still()) button.firstElementChild?.animate([{ rotate: '0deg', scale: 1 }, { rotate: '200deg', scale: 1.25, offset: 0.4 }, { rotate: '360deg', scale: 1 }], { duration: 560, easing: 'cubic-bezier(.3, .7, .3, 1)' });
    said.textContent = '';
    update();
  });

  form.addEventListener('input', ({ target }) => {
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    said.textContent = '';
    if (target.name === 'name' || target.name === 'name-too') {
      name = target.value.trimStart();
      write();
    } else if (target.name === 'world' || target.name === 'world-too') {
      [choice, mixed] = [target.value, {}];
      enter(middle(target));
    } else if (five.includes(target.name)) {
      paint({ [target.name]: target.value }, target);
    } else if (target.name === 'night') {
      night = /** @type {HTMLInputElement} */ (target).checked;
      dress(scene);
    }
    update();
  });
  /** Lets off fireworks over the word, letter by letter. @param {number} [rounds] */
  const celebrate = (rounds = 1) => {
    const word = ids.slice(0, sign().length);
    party = Array.from({ length: rounds }, () => word).flat().map((id, i) => ({ id, wait: 0.1 + i * 0.16 }));
  };
  form.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement) || event.isComposing) return;
    event.preventDefault();
    if (['radio', 'checkbox', 'color'].includes(event.target.type)) return;
    event.target.blur();
    if (event.target.name === 'name' && name && !still()) celebrate();
  });
  for (const [type, on] of /** @type {const} */ ([['focusin', true], ['focusout', false]])) {
    form.addEventListener(type, ({ target }) => {
      if (!(target instanceof HTMLInputElement) || target.name !== 'name') return;
      writing = on;
      write();
    });
  }
  // The desk is in the picture before the town is. Whoever uses it wants to see both, unless they press the way out.
  find('.desk').addEventListener('focusin', (/** @type {FocusEvent} */ { target }) => requestAnimationFrame(() => {
    if (target !== find('.onward') && find('.make').getBoundingClientRect().top > innerHeight * 0.1) find('.make').scrollIntoView();
  }));
  find('#copy').addEventListener('click', async () => {
    const done = await copy(text());
    said.textContent = done ? 'Copied. Now paste it to your agent.' : 'The browser did not allow it. Select the text and copy it by hand.';
    if (!done || !cast || still()) return;
    for (const id of ids.slice(0, sign().length)) cast.tell({ type: 'place', id, state: 'done' }, 'grow');
    celebrate(2);
  });

  update();
  dress();
  return { open, close, enter, layers, camera, text, get scene() { return scene; }, get busy() { return Boolean(next) || writing || party.length > 0; }, get night() { return night; }, world };
}
