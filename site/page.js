/**
 * The page is one long look at one town. How far down you are says where the camera stands, how late
 * it is and which world is in the picture. This decides all of that, and what the town does meanwhile.
 */

import { lightness, tweak } from '../src/color.js';
import { clamp, smooth } from '../src/maths.js';
import { wordsFor } from '../src/rules.js';
import { $, colour, coloured, written } from './code.js';
import { demos } from './demos.js';
import { guide } from './guide.js';
import { maker } from './maker.js';
import { Camera, Cast, run } from './show.js';
import { blueprint, lettered, worlds } from './worlds.js';

/** @typedef {import('./show.js').Scene} Scene */
/** @typedef {import('./show.js').Shot} Shot */
/** @typedef {import('./show.js').Area} Area */
/** @typedef {import('./show.js').Layer} Layer */

const svg = (/** @type {string} */ name) => document.createElementNS('http://www.w3.org/2000/svg', name);
const between = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;

/** The style sheet asks the same thing. */
const narrow = matchMedia('(max-aspect-ratio: 1/1), (max-width: 860px) and (max-aspect-ratio: 4/3)');
/** The line between two worlds goes up this much for every pixel to the right. The style sheet has it in degrees. */
const SLANT = Math.tan((3 * Math.PI) / 180);

// ── Who lives here ─────────────────────────────────────────────────────────────────────────────

const town = [
  { id: 'translations', name: 'Translations', crew: ['Ada', 'Lin'] },
  { id: 'onboarding', name: 'Onboarding', crew: ['Max', 'Noor', 'Sol'] },
  { id: 'webhooks', name: 'Webhooks', crew: ['Kit', 'Ivy'] },
  { id: 'newsletter', name: 'Newsletter', crew: ['Bo', 'Remy', 'Uma'] },
  { id: 'login', name: 'Login page', crew: ['Theo', 'Pia', 'Juno'] },
  { id: 'exports', name: 'Exports', crew: ['Ravi', 'Mika'] },
  { id: 'taxes', name: 'Taxes', crew: ['Zoe', 'Ada'] },
];
const ids = town.map(({ id }) => id);

/** What each of them is up to at the top of the page, before its part of the story, after it, and further down. */
const states = {
  hello: ['ready', 'working', 'reviewing', 'waiting', 'ready', 'done', 'ready'],
  before: ['ready', 'working', 'working', 'working', 'reviewing', 'ready', 'working'],
  after: ['planning', 'working', 'reviewing', 'waiting', 'ready', 'done', 'failed'],
  later: ['done', 'working', 'reviewing', 'working', 'ready', 'done', 'ready'],
};
/** Where a click sends a letter. */
const round = { planning: 'working', working: 'waiting', waiting: 'reviewing', reviewing: 'ready', ready: 'done', done: 'failed', failed: 'planning' };
/** What happens by itself. Every letter stays easy to read. */
const course = { ...round, working: 'reviewing', waiting: 'working', done: 'working', failed: 'working' };

/** @type {Cast} */
let cast;
/** Missing until the first world stands, and for good where nothing can be drawn. @type {ReturnType<typeof run>} */
let show;
const stateOf = (/** @type {string} */ id) => cast.ledger.places.get(id)?.state;
const message = (/** @type {number} */ i, /** @type {string} */ state) => ({ type: 'place', id: ids[i], state });
/** How far the place is that grows while you scroll, from 0 to 1. */
let built = 0.95;
/** Moves everyone who is not there yet. @param {string[]} wanted @param {'grow' | 'settled'} how */
const move = (wanted, how) => {
  wanted.forEach((state, i) => {
    if (stateOf(ids[i]) !== state) cast.tell({ ...town[i], ...message(i, state), progress: i === 1 ? built : 0.95 }, how);
  });
};

// ── The story ──────────────────────────────────────────────────────────────────────────────────

const box = $('#stage');
const wires = /** @type {any} */ ($('#wires'));
const aspect = () => box.clientWidth / Math.max(1, box.clientHeight);
/** How much of the word the camera looks at. It grows while the letters come up. */
let standing = ids.length;
/** Some letters in a part of the screen. @param {string[]} some @param {Area} area @param {number} turn @param {number} [tall] how much air they get */
const aim = (some, area, turn, tall = 12) => cast.frame(some, area, aspect(), { turn, tall });
/** The whole word, above what is written. @param {Room} room @param {number} turn */
const word = ({ top, bottom }, turn) => aim(ids.slice(0, standing), narrow.matches ? [0.04, top, 0.96, clamp(bottom)] : [0.035, 0.1, 0.965, Math.min(0.62, bottom)], turn);
/** One letter, above what is written or beside it. @param {number} i @param {Room} room @param {number} turn @param {number} [tall] */
const close = (i, { top, bottom }, turn, tall) => aim([ids[i]], narrow.matches ? [0.08, top, 0.92, bottom] : [0.5, 0.1, 0.96, 0.9], turn, tall);

/** @typedef {{ top: number, bottom: number }} Room what the words leave of the screen, from 0 to 1 */
/**
 * @typedef {object} Beat a part of the page, and what the town looks like there
 * @property {HTMLElement} element
 * @property {(room: Room, share: number) => Shot} shot `share` is how far through it you are
 * @property {number} night @property {number} side @property {number} foot how much mist there is
 * @property {number} from @property {number} to where it holds still, in pixels down the page @property {number} end where it ends
 * @property {Room} room
 */

/** @param {HTMLElement} element @param {Beat['shot']} shot @param {number} [night] @param {number} [side] @param {number} [foot] @returns {Beat} */
const beat = (element, shot, night = 0, side = 0, foot = 0) => ({ element, shot, night, side, foot, from: 0, to: 0, end: 0, room: { top: 0.09, bottom: 0.5 } });
const partOf = (/** @type {string} */ name) => $(`[data-beat='${name}']`);
const sections = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.world')]);

/** @type {Beat[]} */
const story = [
  beat(partOf('hero'), (room) => word(room, 0), 0, 0, 1),
  beat(partOf('planning'), (room) => close(0, room, 0.1), 0, 1),
  beat(partOf('working'), (room, share) => close(1, room, -0.2 + share * 0.38), 0.1, 1),
  beat(partOf('reviewing'), (room) => close(2, room, -0.08), 0.9, 1),
  beat(partOf('waiting'), (room) => close(3, room, 0.12), 1, 1),
  beat(partOf('ready'), (room) => close(4, room, -0.1), 1, 1),
  beat(partOf('done'), (room) => close(5, room, 0.08, 17), 1, 1),
  beat(partOf('failed'), (room) => close(6, room, -0.12), 0.25, 1),
  beat(partOf('worlds'), (room) => word(room, -0.14), 0, 0, 1),
  ...sections.map((element, i) => beat(element, (room) => word(room, -0.1 + i * 0.055), 0, 0, 1)),
  beat(partOf('anatomy'), (room) => close(1, room, -0.06), 0, 1),
  beat(partOf('steps'), (_, share) => aim(ids, [-0.12, 0.06, 1.12, 0.94], 0.16 - share * 0.4), 0, 1),
];
const lastWorld = story.find(({ element }) => element === sections.at(-1));
/** The creator frames its own word. */
const [make, take] = ['make', 'take'].map((name) => beat(partOf(name), () => aim(ids, [0, 0, 1, 1], 0)));

/** The worlds, in the order they come by. Each one starts where its part of the page does. */
const looks = [$('.hero'), ...sections, $('#how'), $('#maker')].map((element) => ({
  element, top: 0,
  world: () => (element.dataset.look === 'blueprint' ? blueprint : lettered(worlds[element.dataset.world ?? 'cove'].world)),
  night: 'night' in element.dataset ? 1 : 0,
  mist: '#1c4a9c',
  /** @type {Scene | undefined} */ scene: undefined,
}));
const [first, drawing, last] = [looks[0], looks[looks.length - 2], looks[looks.length - 1]];

const measure = () => {
  const high = innerHeight;
  /** A line on the screen, from 0 to 1. @param {number} pixels */
  const share = (pixels) => pixels / Math.max(1, box.clientHeight);
  const rect = (/** @type {string} */ what, /** @type {HTMLElement} */ element) => $(what, element).getBoundingClientRect();
  for (const part of [...story, make, take]) {
    const { top, height } = part.element.getBoundingClientRect();
    const start = top + scrollY;
    // The town gets what the words leave. They stand at the bottom of the screen, or on both ends of it.
    const words = part.element.querySelector('.words, .hello, .turn .caption, .world > div');
    if (words) {
      const foot = part === story[0] ? top + height : words.getBoundingClientRect().bottom;
      const up = foot - Math.min(...[...words.children].map((child) => child.getBoundingClientRect().top));
      part.room = { top: 0.09, bottom: Math.max(0.3, share(high - up) - 0.03) };
      if (words.querySelector('.parts') && narrow.matches) {
        const [said, sheet] = [...words.children].map((child) => child.getBoundingClientRect());
        part.room = { top: share(said.bottom - foot + high) + 0.05, bottom: share(sheet.top - foot + high) - 0.01 };
      }
    }
    const [from, to] = [start + high / 2, start + height - high / 2];
    part.end = start + height;
    // A part that is taller than the screen holds while it fills it. Any other holds around its middle.
    [part.from, part.to] = to - from > high * 0.3 ? [from, to] : [(from + to) / 2 - high * 0.17, (from + to) / 2 + high * 0.17];
  }
  for (const look of looks) look.top = look.element.getBoundingClientRect().top + scrollY;
  make.room = { top: share(rect('.caption', make.element).height), bottom: share(high - rect('.desk', make.element).height) - 0.05 };
  take.room = { top: 0.05, bottom: share(rect('.letter', take.element).top - take.element.getBoundingClientRect().top) - 0.02 };
};

/** @param {Shot} a @param {Shot} b @param {number} t @returns {Shot} */
const mixed = (a, b, t) => ({
  across: between(a.across, b.across, t), near: between(a.near, b.near, t), turn: between(a.turn, b.turn, t),
  size: a.size * (b.size / a.size) ** t,
});

/** How far the mist has to rise to lie behind all of the words. Beside the steps it covers everything. @param {Beat} beat */
const riseOf = ({ element, room }) => (element === $('.anatomy') ? room.top - 0.05 : element === $('.steps') ? 1.3 : 1 - room.bottom);

/** What the town looks like when this spot of the page is in the middle of the screen. @param {number} middle */
function moment(middle) {
  const i = Math.max(0, story.findIndex(({ to }) => middle < to));
  const here = middle >= story[story.length - 1].to ? story[story.length - 1] : story[i];
  const share = clamp((middle - here.from) / Math.max(1, here.to - here.from));
  const before = story[i - 1];
  if (middle >= here.from || !before) return { ...here, rise: riseOf(here), shot: here.shot(here.room, share) };
  const t = smooth(clamp((middle - before.to) / Math.max(1, here.from - before.to)));
  const shot = mixed(before.shot(before.room, 1), here.shot(here.room, 0), t);
  // From letter to letter the camera steps back a little to look over the roofs.
  if (before.side && here.side) shot.size *= 1 + Math.sin(t * Math.PI) * 0.16;
  return { shot, night: between(before.night, here.night, t), side: between(before.side, here.side, t), foot: between(before.foot, here.foot, t), rise: between(riseOf(before), riseOf(here), t) };
}

// ── What is said ───────────────────────────────────────────────────────────────────────────────

/** A message on its way: it leaves the page and lands on a letter. @param {[number, number]} from @param {string} id @param {string} state @returns {Promise<void>} */
const fling = ([x, y], id, state) => new Promise((resolve) => {
  if (!first.scene?.ready || show.still) return resolve();
  const [toX, toY] = first.scene.toScreen(id, 0.3, -1, 4.5);
  const path = svg('path');
  path.setAttribute('d', `M${x} ${y}Q${between(x, toX, 0.55)} ${Math.min(y, toY) - Math.abs(x - toX) * 0.22 - 40} ${toX} ${toY}`);
  path.setAttribute('pathLength', '100');
  path.style.cssText = `--tone: var(--${state}); stroke-dasharray: 18 200`;
  wires.append(path);
  path.animate([{ strokeDashoffset: 18 }, { strokeDashoffset: -100 }], { duration: 580, easing: 'cubic-bezier(.45, 0, .75, 1)' }).onfinish = () => {
    path.remove();
    const ring = svg('circle');
    ring.setAttribute('cx', String(toX));
    ring.setAttribute('cy', String(toY));
    ring.style.setProperty('--tone', `var(--${state})`);
    wires.append(ring);
    ring.animate([{ r: '4px', opacity: 1 }, { r: '64px', opacity: 0 }], { duration: 620, easing: 'ease-out' }).onfinish = () => ring.remove();
    resolve();
  };
});

const stream = $('.stream ol');
/** Adds a line to the stream. @param {object} what @returns {[number, number]} where it stands */
const say = (what) => {
  const [line, code] = ['li', 'code'].map((name) => document.createElement(name));
  code.append(coloured(written(what)));
  line.append(code);
  stream.append(line);
  while (stream.children.length > 9) stream.firstChild?.remove();
  const { width } = line.getBoundingClientRect();
  if (!show.still) stream.animate([{ transform: `translateX(${width}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2, .8, .3, 1)' });
  const { right, top } = $('.stream').getBoundingClientRect();
  return [right - Math.min(width / 2, innerWidth * 0.4), top];
};

/** Sends a letter somewhere the way a server would. @param {number} i @param {string} state */
const send = async (i, state) => {
  const what = message(i, state);
  await fling(say(what), ids[i], state);
  cast.tell({ ...what, progress: 0.95, crew: town[i].crew }, 'grow');
  if (state === 'done' && !show.still) cast.cheer(ids[i], 2);
};

// ── Letters you can press ──────────────────────────────────────────────────────────────────────

const buttons = town.map(({ name }, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = '<span><b></b><i></i></span>';
  button.addEventListener('click', () => {
    quiet = -6;
    send(i, round[stateOf(ids[i]) ?? 'failed']);
  });
  $('.letters').append(button);
  return { button, name, said: '', spot: '' };
});

/** Keeps the names with their letters. */
const label = () => {
  const { scene } = first;
  const { now } = camera;
  if (!scene?.ready || !now) return;
  const unit = box.clientHeight / (now.size * 2);
  buttons.forEach((entry, i) => {
    const state = stateOf(ids[i]);
    // At the top everyone has a sign. After that only whoever it is about.
    entry.button.hidden = !state || (part > 0 && part - 1 !== i);
    if (!state) return;
    if (entry.said !== state) {
      entry.said = entry.button.dataset.state = state;
      const { label: words } = cast.ledger.ruleFor(state);
      $('i', entry.button).textContent = words;
      entry.button.style.setProperty('--tone', `var(--${state})`);
      entry.button.setAttribute('aria-label', `${entry.name}: ${words}. Send it to ${wordsFor(round[state]).toLowerCase()}.`);
    }
    $('b', entry.button).textContent = part > 0 ? entry.name : '';
    const [x, y] = scene.toScreen(ids[i], 0, 4.6);
    const [, top] = scene.toScreen(ids[i], 0, -2, 10);
    const spot = `translate(${(x - unit * 4.7).toFixed(1)}px, ${top.toFixed(1)}px)|${(unit * 9.4).toFixed(1)}px|${(y - top + 8).toFixed(1)}px`;
    if (spot === entry.spot) return;
    entry.spot = spot;
    [entry.button.style.transform, entry.button.style.width, entry.button.style.height] = spot.split('|');
  });
};

// ── One letter at a time ───────────────────────────────────────────────────────────────────────

const slips = ids.map((_, i) => $('.slip', story[i + 1].element));
slips.forEach((slip) => {
  colour($('code', slip));
  slip.classList.add('waits');
});
const count = /** @type {HTMLElement} */ ([...slips[1].querySelectorAll('u')].pop());
const answer = /** @type {HTMLButtonElement} */ ($('#answer'));
const [asked, question] = [$('code', slips[3]), answer.textContent];

/** The part of the story you are in. Whatever still wants to happen in the one before is let go. */
let part = -1;
const enter = async (/** @type {number} */ next) => {
  part = next;
  const how = show.still ? 'settled' : 'grow';
  if (next === 0) return move(states.hello, how);
  if (next > ids.length) return move(states.later, how);
  const i = next - 1;
  if (i === 3) {
    asked.replaceChildren(coloured(written({ ...message(3, 'waiting'), note: 'Can this go out on a Friday?' })));
    Object.assign(answer, { disabled: false, textContent: question });
  }
  move(ids.map((_, k) => (k < i ? states.after[k] : states.before[k])), how);
  const slip = slips[i];
  slip.classList.remove('waits', 'runs');
  // Reading its size makes the browser start the writing again.
  void slip.offsetWidth;
  slip.classList.add('runs');
  if (i === 1) return;
  await new Promise((resolve) => setTimeout(resolve, show.still ? 0 : slip.querySelectorAll('code > *').length * 16 + 120));
  if (part === next) await throwFrom(slip, i, states.after[i]);
};

/** @param {HTMLElement} slip @param {number} i @param {string} state */
const throwFrom = async (slip, i, state) => {
  const now = part;
  const { right, top, left } = slip.getBoundingClientRect();
  await fling(narrow.matches ? [(left + right) / 2, top] : [right, top + 26], ids[i], state);
  if (part !== now) return;
  cast.tell({ ...message(i, state), progress: 0.95, crew: town[i].crew }, show.still ? 'settled' : 'scene');
  if (state === 'done' && !show.still) cast.cheer(ids[i], 9);
};

answer.addEventListener('click', () => {
  Object.assign(answer, { disabled: true, textContent: 'The fire is out' });
  asked.replaceChildren(coloured(written({ ...message(3, 'working'), note: 'On it' })));
  throwFrom(slips[3], 3, 'working');
});

// ── The worlds ─────────────────────────────────────────────────────────────────────────────────

/** Gives a part of the page the colours of its world. @param {typeof first} look @param {import('../src/world.js').World} world @param {boolean} dark @returns {string} the mist behind its words */
const dress = (look, world, dark) => {
  const { water, deep, haze, roof } = dark ? world.night : world.day;
  const pale = lightness(String(water)) > 0.72;
  // On pale water words are as dark as a roof in the shade.
  const [tile] = [roof].flat();
  look.element.style.setProperty('--ink', pale ? tweak(tile, { light: 0.33 - lightness(tile) }) : '#fff');
  return (look.mist = pale ? String(haze) : tweak(String(deep), { light: Math.min(0, 0.36 - lightness(String(deep))) }));
};

const captions = {
  circuit: 'Chips on a board, best seen after dark. It comes with Townlet.',
  candy: 'Five colours, and bubbles in the air. That is all you write down.',
};
for (const look of looks.slice(1, -2)) {
  const { world: id = '' } = look.element.dataset;
  const { name, world, input } = worlds[id];
  dress(look, world, look.night === 1);
  const paints = Object.entries(input?.day ?? {}).map(([color, value]) => [color, [value].flat()[0]]);
  look.element.innerHTML = `<div><h3>${name}</h3><div><p>${captions[id]}</p>${paints.length ? `<ul>${paints.map(([color, hex]) => `<li style="--paint: ${hex}"><b>${color}</b><span>${hex}</span></li>`).join('')}</ul>` : ''}</div></div>`;
}

const studio = maker(/** @type {HTMLFormElement} */ (last.element), {
  still: () => !show || show.still,
  onWorld: (world, dark) => dress(last, world, dark),
});

// ── What the camera sees ───────────────────────────────────────────────────────────────────────

const camera = new Camera();
const player = demos();
const { join } = guide($('#how'), wires);

let seenAt = -1;
/** How far the pointer is from the middle of the screen, from -1 to 1, and how long it has been there. */
let lean = 0;
let leant = 9;
/** Seconds since the page last moved, and since something last happened by itself. */
let rest = 0;
let quiet = 0;
/** Seconds since the first letter could go up. Whoever comes in further down finds everything built. */
let opening = 0;
const OPEN = 0.5 + ids.length * 0.36;

const sceneOf = (/** @type {typeof first} */ look) => (look === last ? studio.scene : look.scene);
const open = (/** @type {typeof first} */ look) => sceneOf(look) ?? (look === last ? studio.open(narrow.matches ? 4 : 10) : (look.scene = cast.open(look.world())));
const shut = (/** @type {typeof first} */ look) => {
  if (look === last) studio.close();
  else if (look.scene) cast.close(look.scene);
  look.scene = undefined;
};

/** @param {number} dt @param {number} now @param {boolean} still */
function direct(dt, now, still) {
  if (player.open) return { layers: [], lively: false };
  const { clientWidth: width, clientHeight: height } = box;
  const y = Math.max(0, scrollY);
  const moved = y !== seenAt;
  // Whoever rushes past a world does not have to wait for it.
  const rushed = Math.abs(y - seenAt) > height * 0.8;
  seenAt = y;
  leant += dt;
  rest = moved ? 0 : rest + dt;
  const middle = y + innerHeight / 2;
  standing = opening < OPEN && !still ? Math.min(ids.length, Math.max(2, Math.ceil((opening - 0.3) / 0.36) + 1)) : ids.length;
  const { shot, night, rise, ...mist } = moment(middle);
  // On a narrow screen all words stand below.
  const [side, foot] = narrow.matches ? [0, Math.max(mist.side, mist.foot)] : [mist.side, mist.foot];

  // The letters come up from the sea one by one.
  if (opening < OPEN) {
    const before = opening;
    opening += dt;
    const atOnce = still || y > height * 0.5;
    if (atOnce) opening = OPEN;
    ids.forEach((id, i) => {
      const at = 0.3 + i * 0.36;
      if (before >= at || opening < at) return;
      say({ type: 'place', id, name: town[i].name, state: states.hello[i] });
      cast.tell({ type: 'place', ...town[i], state: states.hello[i], progress: 0.95 }, atOnce ? 'settled' : 'grow');
    });
    document.documentElement.classList.toggle('up', opening >= OPEN);
  }
  const done = smooth(clamp(now / (OPEN + 1.2)));
  if (!still) shot.turn += lean * 0.045 - between(0.3, 0, done);

  // Which part of the story this is. It has to stay for a moment before anything happens in it.
  const nearest = Math.max(0, story.findIndex(({ to }, i) => middle < (to + (story[i + 1]?.from ?? Infinity)) / 2));
  const { from: begins, to: ends } = story[nearest];
  if (opening >= OPEN && nearest !== part && (rest > 0.12 || (middle > begins - height * 0.32 && middle < ends + height * 0.32))) enter(nearest);
  // The second letter goes up as far as you have scrolled. Until then only its foot is there.
  const share = clamp((middle - story[2].from) / (story[2].to - story[2].from));
  const grown = part > 0 ? Math.round(between(0.1, 0.95, smooth(clamp(share * 1.15))) * 100) / 100 : 0.95;
  if (grown !== built && opening >= OPEN) {
    built = grown;
    count.textContent = built.toFixed(2);
    cast.tell({ ...message(1, 'working'), progress: built }, still ? 'settled' : 'grow');
  }
  quiet += dt;
  if (part === 0 && !still && quiet > 4.5) {
    quiet = 0;
    const i = Math.floor(Math.random() * ids.length);
    send(i, course[stateOf(ids[i]) ?? 'working']);
  }

  // What is written somewhere is gone before the next part pushes it over the roofs.
  for (const { element, end } of story) element.style.setProperty('--left', clamp(((end - y) / height - 0.6) / 0.36).toFixed(2));

  // Every world shows from where its part of the page begins to where the next one does.
  const edge = (SLANT * width) / 2;
  const tops = looks.map(({ top }) => top - y);
  const seen = looks.filter((_, i) => tops[i] < height + edge && (tops[i + 1] ?? Infinity) > -edge);
  /** @type {Layer[]} */
  const layers = seen.flatMap((look) => {
    const i = looks.indexOf(look);
    // The posters cover the last world before the drawing comes into view.
    const top = tops[i];
    const bottom = look.element === lastWorld?.element ? lastWorld.end - y : tops[i + 1] ?? Infinity;
    if (bottom < -edge) return [];
    if (rushed && !sceneOf(look)?.ready) return [];
    const scene = open(look);
    if (!scene.ready) scene.prepare(true);
    const clip = top > -edge && i ? `polygon(0 ${top + edge}px, 100% ${top - edge}px, 100% 100%, 0 100%)` : '';
    const rows = /** @type {[number, number]} */ ([Math.max(0, i ? Math.floor(top - edge) : 0), Math.min(height, Math.ceil(bottom + edge))]);
    if (look !== last) {
      const { style, classList } = scene.frame;
      classList.toggle('above', look === drawing && narrow.matches);
      style.setProperty('--mist', look === first ? `color-mix(in srgb, #0c4a67, #081730 ${(night * 100).toFixed(1)}%)` : look.mist);
      // Words that are on their way to another world take their mist along.
      style.setProperty('--side-mist', (look === first && middle > story[8].from ? 0 : side).toFixed(3));
      style.setProperty('--foot-mist', foot.toFixed(3));
      style.setProperty('--rise', `${(rise * 100).toFixed(1)}%`);
      return [{ scene, camera, shot, night: look === first ? night : look.night, clip, rows }];
    }
    const t = smooth(clamp((middle - make.to) / Math.max(1, take.from - make.to)));
    const own = studio.layers(dt, now, { width, height }, [0.05, between(make.room.top, take.room.top, t), 0.95, between(make.room.bottom, take.room.bottom, t)]);
    for (const { scene: { frame: { style } } } of own) {
      style.setProperty('--foot-mist', (1 - t).toFixed(3));
      style.setProperty('--rise', `${(make.room.top * 100).toFixed(1)}%`);
    }
    // While its world is still coming up, another one that is on its way in has to wait.
    return clip ? [{ ...own[0], clip, rows }] : own.map((layer) => ({ rows, ...layer }));
  });

  if (seen.includes(first)) label();
  $('.letters').hidden = !seen.includes(first);
  $('.letters').inert = part !== 0;
  join(seen.includes(drawing) ? drawing.scene : undefined, ids[1], clamp((middle - story[story.length - 2].from + height * 0.3) / (height * 0.5)) * clamp((story[story.length - 2].to + height * 0.42 - middle) / (height * 0.12)));

  // While you read, the worlds before and after this one get ready. Those further away are given back.
  const [from, to] = [looks.indexOf(seen[0]), looks.indexOf(seen[seen.length - 1])];
  looks.forEach((look, i) => {
    const scene = sceneOf(look);
    if (!scene || (i >= from && i <= to)) return;
    if (i < from - 1 || i > to + 1) shut(look);
    else if (scene.stage.view.width > 1) scene.resize(1, 1, 1);
  });
  if (rest > 0.3 && opening >= OPEN) {
    const next = [looks[to + 1], looks[from - 1]].find((look) => look && !sceneOf(look)?.ready);
    if (next) open(next).prepare();
  }

  return { layers, lively: moved || rest < 0.6 || leant < 1 || layers.length > 1 || opening < OPEN + 2 || (seen.includes(last) && studio.busy) };
}

/** A link to another part of the page goes there at once when the way is long. @param {MouseEvent} event */
function cut(event) {
  const link = event.target instanceof Element && event.target.closest('a');
  if (!link || !link.getAttribute('href')?.startsWith('#') || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const goal = $(link.hash);
  if (Math.abs(goal.getBoundingClientRect().top) < innerHeight * 2.5) return;
  event.preventDefault();
  const root = document.documentElement;
  const { left, top, width, height } = link.getBoundingClientRect();
  root.style.setProperty('--x', `${left + width / 2}px`);
  root.style.setProperty('--y', `${top + height / 2}px`);
  const go = () => {
    root.style.scrollBehavior = 'auto';
    location.hash = link.hash;
    goal.scrollIntoView();
    root.style.scrollBehavior = '';
    camera.jump();
    show.advance(0.2);
    // You can write right away. On a phone the keyboard would come up over the town.
    if (matchMedia('(hover: hover)').matches) $('[name=name]', goal)?.focus({ preventScroll: true });
  };
  if (!document.startViewTransition || show.still) return go();
  const eye = document.startViewTransition(go);
  // Until it is open the page cannot be pressed. So a press opens it at once, and then lands where it was meant to.
  const press = (/** @type {MouseEvent} */ { clientX, clientY }) => {
    eye.skipTransition();
    eye.finished.then(() => {
      const aim = /** @type {HTMLElement | null} */ (document.elementFromPoint(clientX, clientY));
      aim?.focus({ preventScroll: true });
      aim?.click();
    });
  };
  addEventListener('click', press);
  eye.finished.then(() => removeEventListener('click', press));
}

// ── Go ─────────────────────────────────────────────────────────────────────────────────────────

/** Builds the word for the width of the screen. */
const settle = () => {
  const before = cast && [...cast.ledger.places.values()];
  looks.forEach(shut);
  cast = new Cast(ids, narrow.matches ? 4 : 7);
  for (const { id, name, state, progress, crew } of before ?? []) cast.tell({ type: 'place', id, name, state, progress, crew }, 'settled');
  camera.jump();
  studio.camera.jump();
};

settle();
measure();
try {
  // The first world is there before anything moves.
  open(first).prepare(true);
  show = run(box, direct);
  narrow.addEventListener('change', settle);
  new ResizeObserver(measure).observe(document.body);
  addEventListener('resize', measure);
  addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
    if (pointerType !== 'mouse') return show.carry(null);
    show.carry([clientX, clientY]);
    [lean, leant] = [(clientX / innerWidth) * 2 - 1, 0];
  });
  document.documentElement.addEventListener('pointerleave', () => {
    show.carry(null);
    [lean, leant] = [0, 0];
  });
  addEventListener('click', cut);
  Object.assign(window, { town: show, ready: true });
} catch (error) {
  // Without WebGL the page is a picture with words. Everything it says is still there.
  document.documentElement.classList.add('flat');
  slips.forEach((slip) => slip.classList.remove('waits'));
  console.warn('This browser cannot draw the town.', error);
}
