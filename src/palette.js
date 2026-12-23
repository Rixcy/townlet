import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three';
import { isColor, lightness, linear, mix, tweak } from './color.js';

/** @typedef {Record<string, string | string[]>} Colors a colour, or a list that each place picks from */
/** @typedef {(name: string) => string} Get */
/** @typedef {import('./color.js').Triple} Triple */

/**
 * Every colour the default parts use, and how to make it when a palette leaves it out. Most follow
 * from `ground`, `water`, `wall`, `roof` and `accent`, so those five are enough for a whole world.
 * @type {Record<string, string | string[] | ((get: Get) => string | string[])>}
 */
const recipes = {
  // The five to start with
  ground: '#8fbf5f',
  water: '#4fb8c4',
  wall: '#f4e7d0',
  roof: ['#d8653f', '#4f84a3', '#dda03f', '#8a7fb0'],
  accent: (get) => get('roof'),

  // Land and water
  meadow: (get) => tweak(get('ground'), { light: 0.045, hue: -8 }),
  soil: (get) => mix(get('ground'), '#6b4a35', 0.72),
  rock: (get) => mix(get('ground'), '#8b8f98', 0.72),
  sand: (get) => mix(get('wall'), get('ground'), 0.24),
  path: (get) => mix(get('ground'), get('wall'), 0.62),
  leaf: (get) => [
    mix(get('ground'), '#4a9a4c', 0.78),
    mix(get('ground'), '#2f7f5a', 0.86),
    mix(get('ground'), '#86b843', 0.74),
  ],
  trunk: (get) => mix(get('soil'), '#5a3f2e', 0.5),
  crop: (get) => mix(get('ground'), '#efc95a', 0.62),
  flower: (get) => ['#ffffff', tweak(get('accent'), { light: 0.12 }), '#f7d65a'],
  shallow: (get) => mix(get('water'), get('sand'), 0.42),
  deep: (get) => tweak(get('water'), { light: -0.13, hue: 12 }),
  foam: '#ffffff',

  // Buildings
  beam: (get) => mix(get('wall'), '#5a3b28', 0.82),
  wood: (get) => mix(get('wall'), '#a8733f', 0.72),
  stone: (get) => mix(get('rock'), get('wall'), 0.45),
  door: (get) => tweak(get('accent'), { light: -0.12 }),
  glass: (get) => mix('#5d7f93', get('water'), 0.3),
  metal: '#8b95a3',
  cloth: (get) => [get('wall'), mix(get('wall'), get('accent'), 0.35), mix(get('wall'), get('water'), 0.35)],

  // People and their work
  skin: ['#f2c6a0', '#c68a5f', '#8a5a3c', '#e3ac82'],
  crew: ['#e4574c', '#3d8fd1', '#f0b429', '#8b62c9', '#35a47c', '#ee7fae'],
  hat: '#e8c36a',
  helmet: '#ffc93c',
  vest: '#ff7a2f',

  // Light, fire and air
  light: '#ffcf70',
  flame: '#ff8a2a',
  ember: '#ffe08a',
  smoke: '#e9edf0',
  sun: '#fff3dc',
  sky: '#cfe6ff',
  haze: (get) => mix(get('water'), get('sky'), 0.5),

  // What a state looks like
  planning: '#8fa8ff',
  working: '#7ed957',
  reviewing: '#58d5f0',
  waiting: '#ff9a2e',
  ready: '#ffd84d',
  done: '#c9f2d2',
  failed: '#ff5a5a',
  clearing: '#a7afb8',

  // Labels and board
  panel: (get) => mix(tweak(get('deep'), { light: -0.36, chroma: 0.5 }), '#10181c', 0.4),
  ink: '#f6faf7',
  muted: (get) => mix(get('ink'), get('panel'), 0.42),
};

/** These keep their colour after dark. */
const steady = new Set([
  ...['light', 'flame', 'ember', 'sun', 'sky', 'ink', 'muted', 'vest', 'helmet'],
  ...['planning', 'working', 'reviewing', 'waiting', 'ready', 'done', 'failed', 'clearing'],
]);

/** What a colour of the day looks like at night. @param {string} color */
const darker = (color) => mix(tweak(color, { light: -0.1 - lightness(color) * 0.32, chroma: 0.78 }), '#14264d', 0.34);

/** The colours of the night, made from those of the day. @param {Colors} day @returns {Colors} */
function dusk(day) {
  const night = {};
  for (const [name, value] of Object.entries(day)) {
    night[name] = steady.has(name) ? value : Array.isArray(value) ? value.map(darker) : darker(value);
  }
  return { ...night, sun: '#c9dcff', sky: '#7ea2ff', smoke: '#6f7f9c', foam: '#8fb3d9', glass: '#1b2740' };
}

/**
 * Fills in the colours a palette leaves out.
 * @param {Colors} given
 * @returns {Colors}
 */
function complete(given) {
  /** @type {Colors} */
  const full = { ...given };
  /** @type {Get} */
  const get = (name) => {
    if (!(name in full)) {
      const recipe = recipes[name];
      full[name] = typeof recipe === 'function' ? recipe(get) : recipe;
    }
    const value = full[name];
    return Array.isArray(value) ? value[0] : value;
  };
  Object.keys(recipes).forEach(get);
  return full;
}

/**
 * Both palettes of a world, with nothing missing.
 * @param {Colors} [day] @param {Colors} [night]
 */
export function palettes(day = {}, night = {}) {
  const full = complete(day);
  return { day: full, night: { ...dusk(full), ...night } };
}

/** Explains what is wrong with a palette, or returns nothing. @param {unknown} colors */
export function paletteProblem(colors) {
  if (typeof colors !== 'object' || colors === null) return 'is not an object of colours';
  for (const [name, value] of Object.entries(colors)) {
    const list = Array.isArray(value) ? value : [value];
    if (!list.length || !list.every(isColor)) return `needs "${name}" to be '#rrggbb' or a list of those`;
  }
  return null;
}

/** There is room for this many colours, because a piece names its colour with one byte. */
const MOST = 256;

/** @param {Triple} from @param {Triple} to @param {number} share */
const blend = (from, to, share) => /** @type {Triple} */ (from.map((v, k) => v + (to[k] - v) * share));

/**
 * A world's colours on the graphics card, one number each. Pieces are painted by number, so night
 * can fall without drawing anything again. Each colour has three rows: how it looks now, how it
 * looks by day, which is what lamplight brings back, and how it looks now when it shines.
 */
export class Palette {
  /** @type {Map<string, { first: number, count: number }>} */ #lists = new Map();
  /** @type {{ day: Triple, night: Triple, shine: Triple }[]} */ #colors = [];
  #night = 0;

  /** @param {{ day: Colors, night: Colors }} world */
  constructor({ day, night }) {
    this.texture = new DataTexture(new Float32Array(MOST * 3 * 4), MOST, 3, RGBAFormat, FloatType);
    this.texture.minFilter = this.texture.magFilter = NearestFilter;
    for (const name of new Set([...Object.keys(day), ...Object.keys(night)])) {
      const [light, dark] = [day, night].map((colors) => [colors[name] ?? day[name] ?? night[name]].flat());
      this.#lists.set(name, { first: this.#colors.length, count: light.length });
      light.forEach((color, i) => this.#add(color, dark[i % dark.length], steady.has(name)));
    }
  }

  /** Blends from day (0) to night (1). @param {number} night */
  set(night) {
    this.#night = night;
    this.#colors.forEach((_, i) => this.#write(i));
  }

  /**
   * The number of a colour. For a list, `choose` picks which one, or name it as 'roof.2'.
   * @param {string} name a colour of the world, or '#rrggbb'
   * @param {import('./kit.js').Choose} [choose]
   */
  slot(name, choose = () => 0) {
    const [base, index] = name.split('.');
    const { first, count } = this.list(base);
    return first + (index === undefined ? choose(base, count) : Number(index)) % count;
  }

  /** The numbers of a colour: as many as its list has, or one. @param {string} name */
  list(name) {
    let list = this.#lists.get(name);
    if (!list) {
      if (!isColor(name)) console.warn(`Townlet: this world has no colour called "${name}".`);
      list = { first: this.#literal(isColor(name) ? name : '#ffffff'), count: 1 };
      this.#lists.set(name, list);
    }
    return list;
  }

  /** A colour as linear light, for things that are not painted by number. @param {string} name @param {number} night @returns {Triple} */
  at(name, night) {
    const color = this.#colors[this.slot(name)];
    return blend(color.day, color.night, night);
  }

  /**
   * What shines does not get darker at night. Lamps, fires and states shine in the colour the night
   * gives them, and any other colour only does when that is brighter.
   * @param {string} light @param {string} dark @param {boolean} [lamp]
   */
  #add(light, dark, lamp = false) {
    const shine = lamp || lightness(dark) > lightness(light) ? dark : light;
    this.#colors.push({ day: linear(light), night: linear(dark), shine: linear(shine) });
    this.#write(this.#colors.length - 1);
  }

  /** The number of a colour that no palette knows. When all numbers are taken, it is the one that comes nearest. @param {string} color */
  #literal(color) {
    if (this.#colors.length < MOST) {
      this.#add(color, darker(color));
      return this.#colors.length - 1;
    }
    const wanted = linear(color);
    const far = this.#colors.map(({ day }) => Math.hypot(...day.map((v, k) => v - wanted[k])));
    return far.indexOf(Math.min(...far));
  }

  /** @param {number} i */
  #write(i) {
    const { day, night, shine } = this.#colors[i];
    const rows = [blend(day, night, this.#night), day, blend(day, shine, this.#night)];
    rows.forEach((color, row) => /** @type {Float32Array} */ (this.texture.image.data).set([...color, 1], (row * MOST + i) * 4));
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
