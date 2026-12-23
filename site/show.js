/**
 * The show behind the page. `createTown` looks after itself, which is what you want in a dashboard.
 * A page that is scrolled wants to say where the camera stands, how late it is and where one world
 * makes way for the next. So this puts the same stage, director and crew together under another hand.
 */

import { Vector3 } from 'three';
import { Architect } from '../src/architect.js';
import { Bits } from '../src/bits.js';
import { Director } from '../src/director.js';
import { Figures } from '../src/figures.js';
import { Layout } from '../src/layout.js';
import { Ledger } from '../src/ledger.js';
import { smooth } from '../src/maths.js';
import { readMessages } from '../src/messages.js';
import { Palette } from '../src/palette.js';
import { hash } from '../src/random.js';
import { mergeRules } from '../src/rules.js';
import { Scenery } from '../src/scenery.js';
import { Stage } from '../src/stage.js';
import { Party } from './party.js';

/** @typedef {import('../src/world.js').World} World */
/** @typedef {import('../src/layout.js').Cell} Cell */
/** @typedef {[number, number]} Spot a plot, by its place in the grid */
/** @typedef {'scene' | 'grow' | 'settled'} How plays a change when its turn comes, builds it right away, or shows it as if it had always been so */
/** @typedef {[number, number, number, number]} Area a part of the screen: left, top, right and bottom, from 0 to 1 */
/**
 * @typedef {object} Shot what the camera sees
 * @property {number} across @property {number} near where it looks, as the screen sees the ground
 * @property {number} size half the height of the picture
 * @property {number} turn how far it walked around, in radians
 */

const HALF = Math.SQRT2;
/** How steeply the stage looks down. */
const STEEP = 0.72;
const [SIN, COS] = [Math.sin(STEEP), Math.cos(STEEP)];
/** A letter with its roof, and the ground in front of it. */
const TALL = 12;
const FRONT = 4.4;
const WIDE = 5;

/** The ground as the screen sees it, and back again. @param {{ x: number, z: number }} spot */
const flat = ({ x, z }) => ({ across: (x - z) / HALF, near: (x + z) / HALF });
const ground = (/** @type {number} */ across, /** @type {number} */ near) => ({ x: (across + near) / HALF, z: (near - across) / HALF });
const ease = (/** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ dt, /** @type {number} */ seconds) => from + (to - from) * (1 - Math.exp(-dt / seconds));

// ── Where the letters stand ────────────────────────────────────────────────────────────────────

/** How far towards the viewer a plot lies, in plots. */
const nearOf = (/** @type {Spot} */ [q, r]) => q + r * ((1 + Math.sqrt(3)) / 2);

/**
 * Plots side by side as the screen sees them. The grid is turned a little, so the line bounces. It
 * passes just in front of the middle of town.
 * @param {number} left how many stand left of the middle @param {number} right @returns {Spot[]}
 */
function line(left, right) {
  /** @type {Spot[]} */
  const spots = [[0, 1], [1, 0]];
  const next = (/** @type {Spot} */ [q, r], /** @type {number} */ step) =>
    /** @type {Spot[]} */ ([[q + step, r - step], [q + step, r]]).sort((a, b) => Math.abs(nearOf(a) - 0.95) - Math.abs(nearOf(b) - 0.95))[0];
  for (let i = 1; i < left; i++) spots.unshift(next(spots[0], -1));
  for (let i = 1; i < right; i++) spots.push(next(spots[spots.length - 1], 1));
  return left ? spots : spots.slice(1);
}

/**
 * Where a word stands: on one line, or on more when the screen is too narrow for that.
 * @param {string[]} ids @param {number} each how many letters fit on a line
 * @param {boolean} [writing] the word can still grow at its end, so a line never moves to stay in the middle
 */
export function plan(ids, each, writing = false) {
  /** @type {Record<string, Spot>} */
  const places = {};
  /** @type {Set<string>} */
  const taken = new Set(['0,0']);
  /** @type {Spot[]} */
  let first = [];
  for (let i = 0; i * each < ids.length; i++) {
    const some = ids.slice(i * each, (i + 1) * each);
    const left = writing ? Math.min(2, each >> 1) : some.length >> 1;
    const spots = line(left, some.length - left);
    if (!i) first = line(left + 1, some.length - left + 1);
    // One plot to the right and one to the left of that is straight down on the screen.
    spots.forEach(([q, r], k) => {
      places[some[k]] = [q + i, r + i];
      taken.add(`${q + i},${r + i}`);
    });
  }
  // Behind the word lies land that nobody has built on, with gaps for the sea.
  /** @type {Spot[]} */
  const wild = [];
  for (const [q, r] of first) {
    for (const [dq, dr, odds] of [[-1, 0, 88], [0, -1, 80], [-1, -1, 46], [0, -2, 40], [-2, 0, 30]]) {
      const spot = /** @type {Spot} */ ([q + dq, r + dr]);
      if (taken.has(String(spot)) || hash(`wild ${spot}`) % 100 >= odds) continue;
      taken.add(String(spot));
      wild.push(spot);
    }
  }
  return { places, wild };
}

/** A layout that is told where everything goes, and which of it has come up from the sea. */
class Planned extends Layout {
  /** Where the bridge of a plot leads. @type {Map<Cell, Cell>} */ #inner = new Map();
  /** The middle of town is always there. */
  risen = new Set([this.cell(0)]);

  /** @param {World} world @param {ReturnType<typeof plan>} plan */
  constructor(world, { places, wild }) {
    super(/** @type {any} */ (world.shape));
    const cells = new Map(Array.from({ length: 260 }, (_, i) => [`${this.cell(i).q},${this.cell(i).r}`, this.cell(i)]));
    const find = (/** @type {Spot} */ spot) => /** @type {Cell} */ (cells.get(String(spot)));
    /** @type {Record<string, Cell>} */
    this.homes = Object.fromEntries(Object.entries(places).map(([id, spot]) => [id, find(spot)]));
    this.wild = wild.map(find).filter(Boolean);
  }

  land() {
    return [...this.risen];
  }

  /** @param {Cell} cell */
  towardsMiddle(cell) {
    return this.#inner.get(cell) ?? super.towardsMiddle(cell);
  }

  /** A place always comes back to its own plot. @param {string} id */
  take(id) {
    if (this.homes[id] && this.plotOf(id) === undefined) this.restore({ [id]: this.homes[id].index });
    return super.take(id);
  }

  /** Lets the land around a place come up. @param {string} id */
  rise(id) {
    const home = this.homes[id];
    if (this.risen.has(home)) return;
    this.risen.add(home);
    for (const cell of this.wild) if (Math.hypot(cell.x - home.x, cell.z - home.z) < 21) this.risen.add(cell);
    this.#join();
  }

  /** Bridges lead from letter to letter where they can, and over empty land where they must. None ends in the water. */
  #join() {
    this.#inner.clear();
    const homes = new Set(Object.values(this.homes).filter((cell) => this.risen.has(cell)));
    const reached = new Set([this.cell(0)]);
    for (const land of [homes, this.risen]) {
      for (const cell of reached) {
        for (const other of this.around(cell)) {
          if (!other || !land.has(other) || reached.has(other)) continue;
          this.#inner.set(other, cell);
          reached.add(other);
        }
      }
    }
    for (const home of homes) for (let cell = home; !reached.has(cell); cell = super.towardsMiddle(cell)) this.risen.add(cell);
  }
}

// ── What is on the stage ───────────────────────────────────────────────────────────────────────

/** One world on a canvas of its own, showing the places of a cast. */
export class Scene {
  /** How late it is, from 0 to 1. @type {number | undefined} */ night;
  /** What it wears instead of its own colours. @type {World | null} */ #worn = null;
  /** Whether there is something to look at. */ ready = false;
  /** Letters that still have to be drawn before that. @type {Set<string>} */ #todo;
  #work = this.#draw();

  /** @param {Cast} cast @param {World} world */
  constructor(cast, world) {
    this.world = world;
    this.#todo = new Set(cast.ledger.places.keys());
    this.canvas = document.createElement('canvas');
    /** The picture, and whatever the page lays over it. Both are cut along the same edge. */
    this.frame = document.createElement('div');
    this.frame.append(this.canvas);
    this.stage = new Stage(this.canvas, world);
    this.stage.renderer.setScissorTest(true);
    this.layout = new Planned(world, cast.plan);
    const architect = new Architect(world, this.stage.palette);
    this.figures = new Figures(this.stage);
    for (const index of [0, 1, 2]) this.figures.learn(`crew ${index}`, architect.draw('worker', { role: 'crew', index }));
    this.figures.learn('reviewer', architect.draw('worker', { role: 'reviewer', index: 0 }));
    this.figures.learn('clearer', architect.draw('worker', { role: 'clearer', index: 0 }));
    this.bits = new Bits(this.figures, architect, this.stage.palette);
    this.director = new Director({
      stage: this.stage, architect, figures: this.figures, bits: this.bits, layout: this.layout, ledger: cast.ledger,
      viewer: /** @type {any} */ ({ glance() {} }),
      onLand: () => this.stage.setReach(Math.max(20, ...this.layout.land().map(({ x, z }) => Math.hypot(x, z)))),
      onDraw() {},
    });

    this.party = new Party(this.stage);
    // A lamp that whoever looks carries around after dark.
    this.lantern = new Scenery(this.stage);
    this.lantern.show(architect.sketch((kit) => kit.light('light', 8.5, [0, 1.4, 0], { strength: 1.15, halo: 1.5, day: 0 })));
    this.lantern.group.visible = false;
    // Where the next letter goes.
    this.caret = new Scenery(this.stage);
    this.caret.show(architect.sketch((kit) => {
      kit.box('light', [0.7, 8.6, 0.7], [-0.36, 0, -0.78], { turn: Math.PI / 4, glow: 1, blink: 0.9 });
      kit.light('light', 5, [0, 1, 0], { strength: 1, day: 0.2 });
      kit.pulse('light', 3.6, [0, 0.12, 0]);
    }));
    this.caret.group.visible = false;
    this.stage.scene.add(this.lantern.group, this.caret.group);
  }

  *#draw() {
    this.director.rehearse();
    if (!this.#todo.size) this.director.settleAll();
    for (const id of this.#todo) {
      yield;
      this.#todo.delete(id);
      this.layout.rise(id);
      this.director.changed(id, true);
    }
    this.ready = true;
  }

  /** Drawing a world takes a while, so this does one bit of it. @param {boolean} [whole] does all of it */
  prepare(whole = false) {
    do this.#work.next();
    while (whole && !this.ready);
    return this;
  }

  /**
   * Shows what became of a letter.
   * @param {string} id @param {How} how
   */
  change(id, how) {
    if (!this.ready) return this.#todo.add(id);
    this.layout.rise(id);
    if (how !== 'grow') return this.director.changed(id, how === 'settled');
    if (this.director.town.ledger.places.has(id)) this.director.changes.settle(id);
    else this.director.clearing.settle(id);
    // Someone is waiting for this land, so it starts just below the waves.
    for (const plot of this.director.plots.values()) plot.depth = Math.min(plot.depth, 0.66);
  }

  /** @param {number} width @param {number} height @param {number} ratio */
  resize(width, height, ratio) {
    const { pixel } = this.world.look;
    this.stage.resize(width, height, pixel ? 1 / pixel : ratio);
    this.canvas.style.imageRendering = pixel ? 'pixelated' : '';
  }

  /** Whether it has the size and the sharpness of the screen. @param {number} width @param {number} height @param {number} ratio */
  fits(width, height, ratio) {
    const { view, renderer } = this.stage;
    return view.width === width && view.height === height && (Boolean(this.world.look.pixel) || renderer.getPixelRatio() === ratio);
  }

  /**
   * @param {Shot} shot @param {number} night @param {number} now
   * @param {[number, number]} rows the part of the screen where it shows, from top to bottom
   */
  draw({ across, near, size, turn }, night, now, [top, bottom]) {
    const { stage } = this;
    const dusk = smooth(night);
    if (stage.night !== dusk) this.#dusk(dusk);
    stage.renderer.setScissor(0, stage.view.height - bottom, stage.view.width, bottom - top);
    stage.aim({ ...ground(across, near), size, turn, steep: STEEP, above: 0 });
    this.party.tick(now);
    stage.render(now);
  }

  /**
   * Puts on the colours of another world and keeps everything else. Pieces are painted by number, so
   * this is as quick as nightfall.
   * @param {World | null} world
   */
  wear(world) {
    this.#worn = world;
    this.#dusk(this.stage.night);
  }

  /** @param {number} night */
  #dusk(night) {
    const { stage } = this;
    const own = stage.palette;
    if (!this.#worn) return stage.setNight(night);
    const worn = new Palette(this.#worn);
    worn.set(night);
    // The stage reads its light and its sea from the new colours. What is painted goes by the numbers of the old ones.
    stage.palette = worn;
    stage.setNight(night);
    stage.palette = own;
    own.set(night);
    const [to, from] = [own, worn].map(({ texture }) => /** @type {Float32Array} */ (texture.image.data));
    const most = to.length / 12;
    for (const name of Object.keys(this.#worn.day)) {
      if (!(name in this.world.day)) continue;
      const [mine, theirs] = [own.list(name), worn.list(name)];
      for (let i = 0; i < mine.count; i++) {
        for (let row = 0; row < 3; row++) {
          const at = (row * most + theirs.first + (i % theirs.count)) * 4;
          to.set(from.subarray(at, at + 4), (row * most + mine.first + i) * 4);
        }
      }
    }
    worn.dispose();
  }

  /** A spot on a plot, in pixels. @param {string} id @param {number} [across] @param {number} [near] @param {number} [up] */
  toScreen(id, across = 0, near = 0, up = 0) {
    const home = this.layout.homes[id];
    const { x, z } = ground(across, near);
    return this.stage.toScreen(home.x + x, up, home.z + z);
  }

  /** The spot on the ground under a pixel. @param {number} left @param {number} top */
  toGround(left, top) {
    const { camera, view } = this.stage;
    const spot = new Vector3((left / view.width) * 2 - 1, 1 - (top / view.height) * 2, -1).unproject(camera);
    const way = camera.getWorldDirection(new Vector3());
    return spot.addScaledVector(way, -spot.y / way.y);
  }

  dispose() {
    this.lantern.dispose();
    this.caret.dispose();
    this.party.dispose();
    this.director.dispose();
    this.figures.dispose();
    this.stage.dispose();
    this.stage.renderer.forceContextLoss();
    this.frame.remove();
  }
}

/** The places of one word, and every scene that shows them. */
export class Cast {
  /** @type {Set<Scene>} */ scenes = new Set();

  /** @param {string[]} ids @param {number} each how many letters fit on a line @param {boolean} [writing] whether the word can still grow */
  constructor(ids, each, writing) {
    this.ids = ids;
    this.plan = plan(ids, each, writing);
    this.ledger = new Ledger(mergeRules());
    /** Every letter's spot, as the screen sees the ground. Hex and round plots lie in the same spots. */
    this.spots = Object.fromEntries(Object.entries(new Planned(/** @type {any} */ ({ shape: 'hex' }), this.plan).homes).map(([id, cell]) => [id, flat(cell)]));
  }

  /** Opens a world that still has to be prepared before it shows anything. @param {World} world */
  open(world) {
    const scene = new Scene(this, world);
    this.scenes.add(scene);
    return scene;
  }

  /** @param {Scene} scene */
  close(scene) {
    this.scenes.delete(scene);
    scene.dispose();
  }

  /** @param {object | object[]} message @param {How} [how] */
  tell(message, how = 'scene') {
    for (const id of this.ledger.apply(readMessages(message).messages, how === 'settled')) {
      for (const scene of this.scenes) scene.change(id, how);
    }
  }

  /** Confetti over a letter by day, fireworks by night. @param {string} id @param {number} [times] */
  cheer(id, times = 1) {
    for (const { party, layout, stage } of this.scenes) {
      const { x, z } = layout.homes[id];
      for (let i = 0; i < times; i++) {
        const spot = ground((Math.random() - 0.5) * 11, -1.6 - Math.random() * 2);
        const wait = i * 0.34 + Math.random() * 0.12;
        if (stage.night > 0.5) party.rocket(x + spot.x, z + spot.z, { wait });
        else party.confetti(x + spot.x * 0.4, 8, z + spot.z * 0.4, { wait });
      }
    }
  }

  /**
   * How to look at some letters so that they fill a part of the screen.
   * @param {string[]} ids @param {Area} area @param {number} aspect of the whole screen
   * @param {{ turn?: number, tall?: number, front?: number, wide?: number }} [room] what has to be in the picture around them
   * @returns {Shot}
   */
  frame(ids, [left, top, right, bottom], aspect, { turn = 0, tall = TALL, front = FRONT, wide = WIDE } = {}) {
    // Where they stand for a camera that has walked around that far.
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const spots = ids.map((id) => this.spots[id]);
    const across = spots.map((spot) => spot.across * cos + spot.near * sin);
    const near = spots.map((spot) => spot.near * cos - spot.across * sin);
    const [from, to] = [Math.min(...across) - wide, Math.max(...across) + wide];
    const [high, low] = [tall * COS - Math.min(...near) * SIN, -(Math.max(...near) + front) * SIN];
    const size = Math.max((to - from) / 2 / aspect / (right - left), (high - low) / 2 / (bottom - top));
    const x = (from + to) / 2 - (left + right - 1) * size * aspect;
    const z = ((1 - top - bottom) * size - (high + low) / 2) / SIN;
    return { across: x * cos - z * sin, near: x * sin + z * cos, size, turn };
  }
}

/** An eye that goes where it is told, gently. Worlds that show the same word share one. */
export class Camera {
  /** @type {Shot | null} */ now = null;

  /** @param {Shot} shot @param {number} dt @param {boolean} still goes there at once @returns {boolean} whether it moved */
  follow(shot, dt, still) {
    const from = this.now;
    if (!from || still) this.now = { ...shot };
    else for (const key of /** @type {const} */ (['across', 'near', 'size', 'turn'])) from[key] = ease(from[key], shot[key], dt, key === 'turn' ? 0.4 : 0.26);
    return !from || Object.keys(shot).some((key) => Math.abs(shot[key] - from[key]) > 0.002);
  }

  /** Is at the next spot without going there. */
  jump() {
    this.now = null;
  }
}

// ── The loop ───────────────────────────────────────────────────────────────────────────────────

/**
 * @typedef {object} Layer a scene, how it is seen and where it shows
 * @property {Scene} scene @property {Camera} camera @property {Shot} shot @property {number} night
 * @property {string} [clip] a CSS shape @property {[number, number]} [rows] the rows of pixels that shape covers
 */

/**
 * Asks what should be seen, moves there gently, and draws no more than it has to.
 * @param {HTMLElement} box
 * @param {(dt: number, now: number, still: boolean) => { layers: Layer[], lively: boolean }} direct `lively` draws every frame the screen can show
 */
export function run(box, direct) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let [now, last] = [0, 0];
  let [width, height] = [0, 0];
  let ratio = Math.min(2, devicePixelRatio);
  let [frames, late] = [0, 0];
  let lively = true;
  /** Seconds of drawing left to do while everything stands still. */
  let unsettled = 3;
  /** The carried lamp: where it should be, in pixels. @type {[number, number] | null} */
  let lamp = null;

  const measure = () => {
    [width, height] = [box.clientWidth, box.clientHeight];
    unsettled = 3;
  };
  new ResizeObserver(measure).observe(box);
  measure();

  const step = (/** @type {number} */ dt, draw = true) => {
    const still = calm.matches;
    if (!still) now += dt;
    const { layers, lively: moving } = direct(dt, now, still);
    lively = moving;
    unsettled -= dt;
    if (!width || !height) return;

    const seen = new Set(layers.map(({ scene }) => scene.frame));
    for (const frame of [...box.children]) if (!seen.has(/** @type {HTMLDivElement} */ (frame))) frame.remove();
    /** @type {Set<Camera>} */
    const cameras = new Set();
    layers.forEach(({ scene, camera, shot, night, clip = '', rows = [0, height] }, i) => {
      if (!cameras.has(camera) && camera.follow(shot, dt, still)) unsettled = Math.max(unsettled, 0.4);
      cameras.add(camera);
      const { frame } = scene;
      if (frame.parentElement !== box) box.append(frame);
      if (frame.style.zIndex !== String(i)) frame.style.zIndex = String(i);
      if (frame.style.clipPath !== clip) frame.style.clipPath = clip;
      const fresh = !scene.fits(width, height, ratio);
      if (fresh) scene.resize(width, height, ratio);
      const before = scene.night ?? night;
      scene.night = still || Math.abs(night - before) < 0.003 ? night : ease(before, night, dt, 0.35);
      if (scene.night !== night) unsettled = Math.max(unsettled, 0.4);
      scene.director.tick(dt, now, still);
      scene.figures.update();
      scene.caret.tick(dt, now);
      if (!draw || (still && unsettled <= 0 && !fresh)) return;
      const { group } = scene.lantern;
      group.visible = lamp !== null && scene.night > 0.35 && !still;
      if (lamp && group.visible) {
        const { x, z } = scene.toGround(...lamp);
        group.position.set(x, 0, z);
      }
      scene.draw(/** @type {Shot} */ (camera.now), scene.night, now, rows);
    });
  };

  const tick = (/** @type {number} */ time) => {
    requestAnimationFrame(tick);
    const passed = (time - last) / 1000;
    if (!lively && passed < 0.03) return;
    last = time;
    // A slow computer gets fewer pixels rather than fewer frames.
    if (passed < 0.5) [frames, late] = [frames + 1, late + (passed > (lively ? 0.028 : 0.05) ? 1 : 0)];
    if (frames >= 90) {
      if (late > 45 && ratio > 0.8) ratio = Math.max(0.8, ratio * 0.8);
      [frames, late] = [0, 0];
    }
    step(Math.min(passed, 0.1));
  };
  requestAnimationFrame((time) => {
    last = time;
    requestAnimationFrame(tick);
  });

  return {
    /** Something is new, so a show that stands still has to be drawn again. */
    stir: () => (unsettled = Math.max(unsettled, 3)),
    /** Lets time pass at once, for pictures and tests. @param {number} seconds */
    advance(seconds) {
      const steps = Math.max(1, Math.ceil(seconds * 30));
      for (let i = 1; i <= steps; i++) step(seconds / steps, i === steps);
    },
    /** Moves the lamp under the pointer, or puts it away. @param {[number, number] | null} spot */
    carry: (spot) => (lamp = spot),
    get still() {
      return calm.matches;
    },
    get size() {
      return { width, height };
    },
  };
}
