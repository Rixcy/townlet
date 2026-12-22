import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { hash, randomFrom } from './random.js';
import * as shapes from './shapes.js';

/** @typedef {import('./maths.js').Point} Point */
/** @typedef {import('three').Object3D} Object3D */

/**
 * @typedef {object} Placement where a group goes
 * @property {Point} [at]
 * @property {number} [turn] around the upright axis, in radians
 * @property {number} [tilt] forwards
 * @property {number} [lean] sideways
 * @property {number | Point} [scale]
 */

/**
 * @typedef {object} Look how one piece is drawn
 * @property {number} [turn] around the upright axis, in radians
 * @property {number} [tilt] forwards
 * @property {number} [lean] sideways
 * @property {number} [shade] 1 keeps the colour, 0.8 is darker, 1.2 is lighter
 * @property {boolean | number} [glow] shines by day and by night
 * @property {boolean | string} [lit] lights up when night falls, in `light` or a colour you name
 * @property {number} [blink] with `glow`: how many times a second it blinks
 * @property {number} [clear] how see-through it is, from 0 to 1
 * @property {number} [round] cuts the edges by this much
 * @property {number} [sides] how many sides a round shape has
 * @property {number} [detail] how finely a ball is cut
 * @property {boolean} [smooth] hides the facets of a ball or dome
 */

/** How a piece moves by itself. The shaders read these three tables too. */
export const MOVES = { still: 0, sway: 1, smoke: 2, flame: 3, wave: 4, pulse: 5 };
/** When a piece shines. */
export const GLOWS = { never: 0, always: 1, night: 2, blink: 3 };
/** What a see-through piece is. */
export const SURFACES = { plain: 0, ghost: 1, ray: 2, halo: 3, pulse: 4, shade: 5 };

/** Every motion repeats after this many seconds, so the clock can start again without a jump. */
export const LOOP = 1200;
const TAU = Math.PI * 2;
/** The speed nearest to `speed` that makes a whole number of turns in one loop. @param {number} speed @param {number} turn */
export const evenly = (speed, turn) => (Math.round((speed * LOOP) / turn) * turn) / LOOP;

const UP = new Vector3(0, 1, 0);
const round = (v) => Math.round(v * 1000) / 1000;

/**
 * @typedef {object} Piece one shape, painted and put in its place
 * @property {string} key equal pieces have equal keys
 * @property {'solid' | 'clear' | 'shine'} layer
 * @property {shapes.Shape} shape
 * @property {number[]} matrix
 * @property {Point} pivot where it stands
 * @property {number} color
 * @property {number} shade makes the colour darker or lighter
 * @property {number} shine the colour it shines in
 * @property {number} glow @property {number} glows
 * @property {number} move @property {[number, number, number, number]} motion
 * @property {number} surface @property {number} alpha
 * @property {boolean} worn takes the colour of whoever wears it
 */

/**
 * @typedef {object} Lamp light that falls on everything around it
 * @property {string} key
 * @property {number[]} matrix
 * @property {number} color
 * @property {number} strength
 * @property {number} day how much of it is left by day
 * @property {number} flicker
 * @property {boolean} ray a beam instead of a pool
 */

/**
 * @typedef {object} Mover a group that is moved by code on every frame
 * @property {string} key
 * @property {number[]} matrix
 * @property {number} phase
 * @property {Drawing} drawing
 * @property {(part: Object3D, seconds: number) => void} animate
 */

/** @typedef {{ pieces: Piece[], lamps: Lamp[], movers: Mover[] }} Drawing */

/**
 * @callback Choose picks from a colour that is a list, so a place keeps the same roof everywhere
 * @param {string} name the colour's name
 * @param {number} count how many there are
 * @returns {number}
 */

/**
 * @typedef {object} Setting what the kit needs to know about the town it draws in
 * @property {(name: string, choose: Choose) => number} slot finds a colour's number
 * @property {[number, number][]} outline the shape of a plot
 * @property {(kit: Kit, name: string, info: object) => void} part draws another part of the world
 */

/** @returns {Drawing} */
export const blank = () => ({ pieces: [], lamps: [], movers: [] });

/**
 * The drawing kit. A world's parts get one and build with it.
 *
 * Shapes stand on `at`, which is `[x, y, z]` with y up. Balls and rings are centred on it. A person
 * is one unit tall. Colours are names from the world's palette, or '#rrggbb'.
 */
export class Kit {
  /** @type {Matrix4} */ #matrix = new Matrix4();
  /** @type {() => number} */ #random;
  /** @type {string} */ #seed;
  /** @type {{ amount: number, pivot: Point } | null} */ #sway = null;
  /** @type {string | null} */ #ghost = null;
  /** @type {Setting} */ #setting;
  /** @type {Choose} */ #choose;

  /** @param {Setting} setting @param {string} seed @param {Choose} [choose] */
  constructor(setting, seed, choose = (name, count) => hash(`${seed}/${name}`) % count) {
    this.#setting = setting;
    this.#seed = seed;
    this.#random = randomFrom(seed);
    this.#choose = choose;
    /** @type {Drawing} */
    this.drawing = blank();
  }

  // ── Chance ───────────────────────────────────────────────────────────────────────────────────

  /** A number that stays the same for this place. @param {number} [min] @param {number} [max] */
  random(min = 0, max = 1) {
    return min + this.#random() * (max - min);
  }

  /** One of a list. @template T @param {readonly T[]} list @returns {T} */
  pick(list) {
    return list[Math.floor(this.#random() * list.length)];
  }

  /** True this often, from 0 to 1. @param {number} odds */
  chance(odds) {
    return this.#random() < odds;
  }

  // ── Shapes ───────────────────────────────────────────────────────────────────────────────────

  /** A box. @param {string} color @param {Point} size width, height, depth @param {Point} [at] @param {Look} [look] */
  box(color, size, at, look = {}) {
    if (!look.round) return this.#put(shapes.box(), color, size, at, look);
    return this.#put(shapes.softBox(size[0], size[1], size[2], look.round), color, [1, 1, 1], at, look);
  }

  /** A round post. @param {string} color @param {[number, number, number?]} size radius, height, and radius at the top @param {Point} [at] @param {Look} [look] */
  post(color, [radius, height, top = radius], at, look = {}) {
    const wide = Math.max(radius, 0.001);
    return this.#put(shapes.post(look.sides ?? 6, round(top / wide)), color, [wide * 2, height, wide * 2], at, look);
  }

  /** A cone. @param {string} color @param {[number, number]} size radius, height @param {Point} [at] @param {Look} [look] */
  cone(color, [radius, height], at, look = {}) {
    return this.#put(shapes.cone(look.sides ?? 6), color, [radius * 2, height, radius * 2], at, look);
  }

  /** A ball, centred on `at`. @param {string} color @param {number | Point} size radius, or one radius for each direction @param {Point} [at] @param {Look} [look] */
  ball(color, size, at, look = {}) {
    const [x, y, z] = typeof size === 'number' ? [size, size, size] : size;
    return this.#put(shapes.ball(look.detail ?? 1, look.smooth ?? false), color, [x * 2, y * 2, z * 2], at, look);
  }

  /** Half a ball. @param {string} color @param {[number, number]} size radius, height @param {Point} [at] @param {Look} [look] */
  dome(color, [radius, height], at, look = {}) {
    const shape = shapes.dome(look.sides ?? 10, look.detail ?? 3, look.smooth ?? false);
    return this.#put(shape, color, [radius * 2, height, radius * 2], at, look);
  }

  /** A roof with two slopes, its ridge along x. @param {string} color @param {Point} size @param {Point} [at] @param {Look} [look] */
  gable(color, size, at, look = {}) {
    return this.#put(shapes.gable(), color, size, at, look);
  }

  /** A roof with four slopes. @param {string} color @param {Point} size @param {Point} [at] @param {Look & { ridge?: number }} [look] `ridge` is how much of its length the ridge keeps, from 0 (a pyramid) to 1 */
  hip(color, size, at, look = {}) {
    return this.#put(shapes.hip(look.ridge ?? 0), color, size, at, look);
  }

  /** A ramp that climbs away from the front. @param {string} color @param {Point} size @param {Point} [at] @param {Look} [look] */
  wedge(color, size, at, look = {}) {
    return this.#put(shapes.wedge(), color, size, at, look);
  }

  /** A ring lying flat, centred on `at`. @param {string} color @param {[number, number]} size radius, thickness @param {Point} [at] @param {Look} [look] */
  ring(color, [radius, thickness], at, look = {}) {
    const shape = shapes.ring(look.sides ?? 16, round(thickness / radius));
    return this.#put(shape, color, [radius * 2, radius * 2, radius * 2], at, look);
  }

  /** A straight bar between two points. @param {string} color @param {Point} from @param {Point} to @param {number} [thickness] @param {Look} [look] */
  bar(color, from, to, thickness = 0.1, look = {}) {
    const way = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const length = way.length();
    const spin = new Quaternion().setFromUnitVectors(UP, way.normalize());
    const shape = look.sides ? shapes.post(look.sides, 1) : shapes.box();
    const local = new Matrix4().compose(new Vector3(...from), spin, new Vector3(thickness, length, thickness));
    return this.#put(shape, color, null, from, look, local);
  }

  /** Any flat outline without dents, given a height. @param {string} color @param {[number, number][]} outline corners as [x, z] @param {number} height @param {Point} [at] @param {Look} [look] */
  slab(color, outline, height, at, look = {}) {
    return this.#put(shapes.slab(outline, height, look.round ?? 0), color, [1, 1, 1], at, look);
  }

  /** An outline spun around the upright axis, for vases, bells and towers. @param {string} color @param {[number, number][]} profile [radius, height] from bottom to top @param {Point} [at] @param {Look} [look] */
  spun(color, profile, at, look = {}) {
    return this.#put(shapes.spun(profile, look.sides ?? 10), color, [1, 1, 1], at, look);
  }

  /** Any three.js geometry. @param {string} color @param {import('three').BufferGeometry} geometry @param {Point} [at] @param {Look} [look] */
  mesh(color, geometry, at, look = {}) {
    return this.#put(shapes.fromGeometry(geometry), color, [1, 1, 1], at, look);
  }

  /** A slab in the shape of the plot. @param {string} color @param {number} height @param {number} y @param {Look & { grow?: number }} [look] `grow` makes it wider, or smaller when negative */
  tile(color, height, y, look = {}) {
    return this.slab(color, shapes.grow(this.#setting.outline, look.grow ?? 0), height, [0, y, 0], look);
  }

  // ── Things that live ─────────────────────────────────────────────────────────────────────────

  /** A window that lights up at night. It faces the front. @param {[number, number]} size @param {Point} at @param {Look} [look] `lit: false` keeps it dark */
  window([width, height], at, look = {}) {
    return this.box('glass', [width, height, 0.06], at, { lit: true, ...look });
  }

  /** A flag that waves from its pole. @param {string} color @param {[number, number]} size @param {Point} at @param {Look} [look] */
  flag(color, [width, height], at, look = {}) {
    return this.#put(shapes.sheet(6), color, [width, height, 1], at, look, null, {
      move: MOVES.wave,
      motion: [0.11, evenly(2.6, TAU)],
    });
  }

  /** Puffs that rise and fade. @param {string} color @param {Point} at @param {{ size?: number, height?: number, count?: number, speed?: number, glow?: number | boolean }} [smoke] */
  smoke(color, at, { size = 0.2, height = 2, count = 4, speed = 0.16, glow = false } = {}) {
    for (let i = 0; i < count; i++) {
      this.#put(shapes.ball(0, false), color, [size * 2, size * 2, size * 2], at, { glow }, null, {
        move: MOVES.smoke,
        motion: [height, evenly(speed, 1), i / count],
      });
    }
    return this;
  }

  /** A fire, with the light it gives. @param {Point} at @param {number} [size] */
  fire(at, size = 1) {
    const flames = [
      ['flame', 0.34, 1.25, 0, 0.75],
      ['flame', 0.22, 0.8, 0.2, 0.75],
      ['flame', 0.2, 0.7, -0.19, 0.75],
      ['ember', 0.18, 0.75, 0.02, 1],
    ];
    flames.forEach(([color, radius, height, x, glow], i) => {
      const [r, h] = [Number(radius) * size, Number(height) * size];
      const foot = /** @type {Point} */ ([at[0] + Number(x) * size, at[1], at[2] + (i % 2) * 0.12 * size]);
      this.#put(shapes.cone(5), String(color), [r * 2, h, r * 2], foot, { glow: Number(glow) }, null, {
        move: MOVES.flame,
        motion: [0.2, evenly(1, TAU), i / 4],
      });
    });
    return this.light('flame', 5 * size, [at[0], at[1] + 0.8 * size, at[2]], { strength: 1.4, halo: 1.5 * size, day: 0.3, flicker: 0.18 });
  }

  /**
   * Light that falls on the ground and on whatever stands near.
   * @param {string} color
   * @param {number} radius how far it reaches
   * @param {Point} at
   * @param {{ strength?: number, halo?: number, day?: number, flicker?: number }} [light] `halo` is the glow around the lamp itself, `day` how much is left by day
   */
  light(color, radius, at, { strength = 1, halo = 0, day = 0.1, flicker = 0 } = {}) {
    if (this.#ghost) return this;
    const local = new Matrix4().makeTranslation(...at).scale(new Vector3(radius, 1, radius));
    this.#lamp(color, local, { strength, day, flicker, ray: false });
    if (halo) {
      this.#put(shapes.sheet(1), color, [halo, halo, 1], at, { clear: 1 - Math.min(1, strength * 0.5) }, null, {
        layer: 'shine',
        surface: SURFACES.halo,
        motion: [day, 0, 0, halo],
      });
    }
    return this;
  }

  /**
   * A beam of light, such as a lighthouse or a spotlight. It points to the front.
   * @param {string} color
   * @param {[number, number]} size how long it is, and how wide at its end
   * @param {Point} at
   * @param {{ turn?: number, tilt?: number, strength?: number, day?: number }} [ray]
   */
  ray(color, [length, width], at, { turn = 0, tilt = 0.35, strength = 1, day = 0.6 } = {}) {
    if (this.#ghost) return this;
    const flat = Math.cos(tilt) * length;
    const local = placed({ at, turn }).multiply(new Matrix4().makeScale(width, 1, flat));
    this.#lamp(color, local, { strength, day, flicker: 0, ray: true });
    const cone = placed({ at, turn, tilt: tilt + Math.PI / 2 }).multiply(
      new Matrix4().makeScale(width, length, width).multiply(new Matrix4().makeRotationX(Math.PI)).multiply(new Matrix4().makeTranslation(0, -1, 0)),
    );
    return this.#put(shapes.cone(14), color, null, at, {}, cone, {
      layer: 'shine',
      surface: SURFACES.ray,
      motion: [day, length, 0, strength],
    });
  }

  /** A slow ring that spreads over the ground and asks to be noticed. @param {string} color @param {number} radius @param {Point} at */
  pulse(color, radius, at) {
    for (let i = 0; i < 2; i++) {
      this.#put(shapes.ring(28, 0.05), color, [radius * 2, radius * 2, radius * 2], at, {}, null, {
        layer: 'shine',
        surface: SURFACES.pulse,
        move: MOVES.pulse,
        motion: [1, evenly(0.3, 1), i / 2],
      });
    }
    return this;
  }

  /** A soft dark patch that seats things on the ground. @param {[number, number]} size width, depth @param {Point} [at] @param {number} [strength] */
  shade([width, depth], at = [0, 0.03, 0], strength = 0.5) {
    const local = placed({ at }).multiply(new Matrix4().makeScale(width, 1, depth)).multiply(new Matrix4().makeRotationX(-Math.PI / 2)).multiply(new Matrix4().makeTranslation(-0.5, -0.5, 0));
    return this.#put(shapes.sheet(1), '#000000', null, at, { clear: 1 - strength }, local, { surface: SURFACES.shade });
  }

  // ── Groups ───────────────────────────────────────────────────────────────────────────────────

  /**
   * Draws a group somewhere else. Chance starts afresh in each group, so what one group draws never
   * changes another. With `sway` the whole group leans in the wind.
   * @param {Placement & { sway?: number }} place @param {(kit: Kit) => void} draw
   */
  group(place, draw) {
    const before = { matrix: this.#matrix, random: this.#random, seed: this.#seed, sway: this.#sway };
    this.#matrix = this.#matrix.clone().multiply(placed(place));
    this.#seed = `${before.seed}/${(place.at ?? [0, 0, 0]).map(round).join()}`;
    this.#random = randomFrom(this.#seed);
    if (place.sway) this.#sway = { amount: place.sway, pivot: pointOf(this.#matrix) };
    draw(this);
    this.#matrix = before.matrix;
    this.#random = before.random;
    this.#seed = before.seed;
    this.#sway = before.sway;
    return this;
  }

  /**
   * Draws a group that code moves on every frame. `animate` gets the group, at rest where you placed
   * it, and the time in seconds.
   * @param {Placement} place @param {(kit: Kit) => void} draw
   * @param {(part: Object3D, seconds: number) => void} animate
   */
  moving(place, draw, animate) {
    if (this.#ghost) return this.group(place, draw);
    const matrix = this.#matrix.clone().multiply(placed(place)).toArray();
    const seed = `${this.#seed}/${(place.at ?? [0, 0, 0]).map(round).join()}`;
    const kit = new Kit(this.#setting, seed, this.#choose);
    draw(kit);
    const { pieces, lamps, movers } = kit.drawing;
    const key = [matrix.map(round), ...[...pieces, ...lamps, ...movers].map((p) => p.key)].join('|');
    this.drawing.movers.push({ key, matrix, phase: hash(seed) % 100, drawing: kit.drawing, animate });
    return this;
  }

  /** Draws a group as a see-through plan of itself. @param {string} color @param {(kit: Kit) => void} draw */
  ghost(color, draw) {
    this.#ghost = color;
    draw(this);
    this.#ghost = null;
    return this;
  }

  /** Draws another part of the world here. @param {string} name @param {object} [info] */
  part(name, info = {}) {
    this.#setting.part(this, name, info);
    return this;
  }

  // ── Inside ───────────────────────────────────────────────────────────────────────────────────

  /** The number of a colour. @param {string} color */
  #slot(color) {
    return this.#setting.slot(color, this.#choose);
  }

  /** @param {string} color @param {Matrix4} local @param {Omit<Lamp, 'key' | 'matrix' | 'color'>} lamp */
  #lamp(color, local, lamp) {
    const matrix = this.#matrix.clone().multiply(local).toArray();
    const slot = this.#slot(color);
    const key = `lamp|${slot}|${matrix.map(round).join()}|${lamp.strength}`;
    this.drawing.lamps.push({ key, matrix, color: slot, ...lamp });
  }

  /**
   * @param {shapes.Shape} shape @param {string} color @param {Point | null} size
   * @param {Point} [at] @param {Look} [look] @param {Matrix4 | null} [local]
   * @param {{ layer?: Piece['layer'], surface?: number, move?: number, motion?: number[] }} [extra]
   */
  #put(shape, color, size, at = [0, 0, 0], look = {}, local = null, extra = {}) {
    let { layer = 'solid', surface = SURFACES.plain, move = MOVES.still } = extra;
    if (this.#ghost && (move !== MOVES.still || layer === 'shine' || surface === SURFACES.shade)) return this;

    const matrix = this.#matrix.clone().multiply(local ?? placed({ ...look, at, scale: size ?? 1 }));
    const pivot = pointOf(this.#matrix.clone().multiply(new Matrix4().makeTranslation(...at)));
    const slot = this.#slot(this.#ghost ?? color);
    const spot = hash(matrix.elements.map(round).join());

    let [glows, shine] = [GLOWS.never, slot];
    if (look.glow) glows = look.blink ? GLOWS.blink : GLOWS.always;
    else if (look.lit) {
      glows = GLOWS.night;
      shine = this.#slot(look.lit === true ? 'light' : look.lit);
    }
    const glow = look.glow ? (look.glow === true ? 1 : look.glow) : 1;

    // No two pieces are quite the same shade, which keeps large plain walls from looking like plastic.
    const shade = (look.shade ?? 1) * (glows || surface ? 1 : 0.97 + (spot % 61) / 1000);
    let motion = [0, 0, 0, 0].map((v, i) => extra.motion?.[i] ?? v);
    if (look.blink) motion = [0, evenly(look.blink, 1), (spot % 97) / 97, 0];
    else if (glows === GLOWS.night) motion[2] = (spot % 97) / 97;
    let stand = pivot;
    if (this.#sway && move === MOVES.still && glows !== GLOWS.blink) {
      move = MOVES.sway;
      stand = this.#sway.pivot;
      motion = [this.#sway.amount, evenly(1.1, TAU), hash(stand.map(round).join()) % 7, 0];
    }

    let alpha = 1 - (look.clear ?? 0);
    if (this.#ghost) [surface, alpha] = [SURFACES.ghost, 0.5];
    if (layer === 'solid' && (alpha < 1 || surface !== SURFACES.plain)) layer = 'clear';

    const piece = {
      layer, shape, matrix: matrix.toArray(), pivot: stand, color: slot, shade, shine, glow, glows, move,
      motion: /** @type {Piece['motion']} */ (motion),
      surface, alpha, worn: color === 'crew', key: '',
    };
    piece.key = [
      shape.key, layer, slot, shine, glows, move, surface, round(alpha), round(glow), round(shade),
      ...piece.matrix.map(round), ...motion.map(round),
    ].join();
    this.drawing.pieces.push(piece);
    return this;
  }
}

/** @param {Placement} place */
function placed({ at = [0, 0, 0], turn = 0, tilt = 0, lean = 0, scale = 1 }) {
  return new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(tilt, turn, lean, 'YXZ')),
    typeof scale === 'number' ? new Vector3(scale, scale, scale) : new Vector3(...scale),
  );
}

/** @param {Matrix4} matrix @returns {Point} */
const pointOf = ({ elements }) => [elements[12], elements[13], elements[14]];
