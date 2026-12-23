import { clamp } from './maths.js';
import { hash } from './random.js';

/**
 * Where everything goes. A place keeps its plot for as long as it stands, new places take the free
 * plot nearest the middle, and nothing ever moves.
 *
 * Plots lie flat on x and z. The town is seen from +x and +z, so that corner is a plot's front.
 */

/** @typedef {import('./maths.js').Flat} Flat */

/**
 * @typedef {object} Cell one plot
 * @property {number} index 0 is the middle of town
 * @property {number} far how far from the middle it counts as
 * @property {number} q @property {number} r its place in the grid
 * @property {number} x @property {number} z
 */

/** The empty strip between two plots. */
const GAP = 1.9;
/** Screens are wide, so a town may grow this much wider than it is deep. */
const WIDE = 1.35;
/** How far from the coast a way from outside starts. */
const OUTSIDE = 26;
/** A town has room for this many plots. More places than that are only listed. */
const PLOTS = 260;
const FRONT = Math.PI / 4;

/** @param {number} count @param {number} radius @param {number} start @returns {Flat[]} */
const corners = (count, radius, start) =>
  Array.from({ length: count }, (_, i) => {
    const angle = start + (i / count) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });

/** Takes the sharpness off an outline. @param {Flat[]} outline @param {number} by @returns {Flat[]} */
const blunt = (outline, by) =>
  outline.flatMap((point, i) => {
    const towards = (/** @type {Flat} */ other) => {
      const share = by / Math.hypot(other[0] - point[0], other[1] - point[1]);
      return /** @type {Flat} */ ([point[0] + (other[0] - point[0]) * share, point[1] + (other[1] - point[1]) * share]);
    };
    return [towards(outline[(i + outline.length - 1) % outline.length]), towards(outline[(i + 1) % outline.length])];
  });

const sixWays = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const fourWays = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const hexPitch = 5.6 * Math.sqrt(3) + GAP;
const squarePitch = 9.6 + GAP;
const hexSpot = (q, r) => /** @type {Flat} */ ([hexPitch * (q + r / 2), (hexPitch * Math.sqrt(3) * r) / 2]);

/** The shapes a plot can have. `corner` is where the strips between plots meet. */
export const SHAPES = {
  hex: {
    outline: blunt(corners(6, 5.6, Math.PI / 6), 0.5),
    ways: sixWays, spot: hexSpot, pitch: hexPitch, corner: hexPitch / Math.sqrt(3), turn: Math.PI / 6,
  },
  round: {
    outline: corners(24, 5.1, 0),
    ways: sixWays, spot: hexSpot, pitch: hexPitch, corner: hexPitch / Math.sqrt(3), turn: Math.PI / 6,
  },
  square: {
    outline: blunt(corners(4, 4.8 * Math.SQRT2, FRONT), 0.45),
    ways: fourWays,
    spot: (q, r) => /** @type {Flat} */ ([squarePitch * q, squarePitch * r]),
    pitch: squarePitch, corner: squarePitch / Math.SQRT2, turn: FRONT,
  },
};

/** How far a spot is from an outline: below zero inside, above zero outside. @param {Flat[]} outline */
export const distanceTo = (outline) => (/** @type {number} */ x, /** @type {number} */ z) => {
  let near = Infinity;
  let inside = true;
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i];
    const [bx, bz] = outline[(i + 1) % outline.length];
    const [ex, ez, px, pz] = [bx - ax, bz - az, x - ax, z - az];
    const along = clamp((px * ex + pz * ez) / (ex * ex + ez * ez));
    near = Math.min(near, Math.hypot(px - ex * along, pz - ez * along));
    if (ex * pz - ez * px < 0) inside = false;
  }
  return inside ? -near : near;
};

export class Layout {
  /** @type {Cell[]} nearest the middle first */ #cells;
  /** @type {Map<string, Cell>} */ #byGrid = new Map();
  /** @type {Map<string, number>} */ #plots = new Map();
  /** Plots kept free for places that were here before. @type {Map<string, number>} */ #kept = new Map();

  /** @param {keyof typeof SHAPES} [shape] */
  constructor(shape = 'hex') {
    this.shape = SHAPES[shape];
    const size = 24;
    const cells = [];
    for (let q = -size; q <= size; q++) {
      for (let r = -size; r <= size; r++) {
        const [x, z] = this.shape.spot(q, r);
        const far = Math.hypot((x - z) / WIDE, x + z) / Math.SQRT2;
        cells.push({ index: 0, far, q, r, x, z });
      }
    }
    // Two plots on opposite sides are equally far. The one in the front goes first.
    this.#cells = cells.sort((a, b) => Math.round((a.far - b.far) * 100) || b.x + b.z - a.x - a.z || a.x - b.x).slice(0, PLOTS);
    this.#cells.forEach((cell, index) => {
      cell.index = index;
      this.#byGrid.set(`${cell.q},${cell.r}`, cell);
    });
  }

  /** @param {number} index @returns {Cell} */
  cell(index) {
    return this.#cells[index];
  }

  /** The plot of a place, or undefined. @param {string} id */
  plotOf(id) {
    return this.#plots.get(id);
  }

  /** Gives a place its plot, the same one every time. Undefined when the town is full. @param {string} id */
  take(id) {
    const mine = this.#plots.get(id) ?? this.#kept.get(id);
    const taken = new Set([0, ...this.#plots.values(), ...this.#kept.values()]);
    const plot = mine ?? this.#cells.find(({ index }) => !taken.has(index))?.index;
    if (plot !== undefined) this.#plots.set(id, plot);
    this.#kept.delete(id);
    return plot;
  }

  /** @param {string} id */
  release(id) {
    this.#plots.delete(id);
  }

  /** Which place has which plot, to keep across reloads. */
  save() {
    return Object.fromEntries([...this.#kept, ...this.#plots]);
  }

  /** Keeps the plots of an earlier town free until its places are back. What makes no sense is left out. @param {unknown} plots */
  restore(plots) {
    if (typeof plots !== 'object' || plots === null) return;
    const taken = new Set();
    for (const [id, index] of Object.entries(plots)) {
      if (!Number.isInteger(index) || index < 1 || index >= PLOTS || taken.has(index)) continue;
      taken.add(index);
      this.#kept.set(id, index);
    }
  }

  /** Whoever was coming back is back. The plots that are still kept free are for anyone. */
  forget() {
    this.#kept.clear();
  }

  /** The plots that places have, the middle of town included. */
  get used() {
    return [0, ...this.#plots.values()].map((index) => this.cell(index));
  }

  /**
   * The plots that exist for the places there are now: everything a little further out than the
   * furthest place, and some of what lies beyond, so the town has a ragged coast.
   */
  land() {
    const { pitch } = this.shape;
    const full = Math.max(pitch * 1.02, ...this.used.map((cell) => cell.far)) + pitch * 0.55;
    return this.#cells.filter(({ q, r, far }) => far <= full || (far <= full + pitch && hash(`land ${q},${r}`) % 100 < 58));
  }

  /** The plots next to a plot, one for each side. @param {Cell} cell */
  around(cell) {
    return this.shape.ways.map(([q, r]) => this.#byGrid.get(`${cell.q + q},${cell.r + r}`));
  }

  /** The neighbour one step closer to the middle, where a plot's bridge leads. @param {Cell} cell */
  towardsMiddle(cell) {
    const near = this.around(cell).filter((other) => other !== undefined);
    return near.reduce((best, other) => (Math.hypot(other.x, other.z) < Math.hypot(best.x, best.z) - 0.01 ? other : best));
  }

  /** Where the bridge of each plot leads. Every place can be reached from the middle of town. */
  bridges() {
    /** @type {Map<number, Cell>} */
    const bridges = new Map();
    for (let cell of this.used) {
      while (cell.index && !bridges.has(cell.index)) {
        const inner = this.towardsMiddle(cell);
        bridges.set(cell.index, inner);
        cell = inner;
      }
    }
    return bridges;
  }

  /** The corner of a plot nearest the viewer. @param {Cell} cell @returns {Flat} */
  frontOf(cell) {
    const { corner, turn } = this.shape;
    return [cell.x + Math.cos(turn) * corner, cell.z + Math.sin(turn) * corner];
  }

  /**
   * The way to the front of a plot, along the strips between plots and never through a bridge. Going
   * around the bridges always works: they form a tree, and a tree encloses nothing.
   * @param {Cell} target
   * @param {Cell} [from] the plot to come from; without one, the way starts outside the town
   * @returns {Flat[]}
   */
  way(target, from) {
    const { ways, corner, turn } = this.shape;
    const [plotsAtJoint, step] = ways.length === 4 ? [4, 2] : [3, 3];
    // Corner i of a plot lies between its sides i and i + 1. Every plot that shares the corner works
    // out the same name for it, in whole numbers.
    const nameOf = (/** @type {Cell} */ { q, r }, /** @type {number} */ i) => {
      const [a, b] = [ways[i], ways[(i + 1) % ways.length]];
      return `${step * q + a[0] + b[0]},${step * r + a[1] + b[1]}`;
    };
    const land = this.land();
    const bridges = this.bridges();
    const joined = (a, b) => bridges.get(a.index) === b || bridges.get(b.index) === a;
    /** @type {Map<string, { point: Flat, next: string[], plots: number }>} */
    const joints = new Map();
    for (const cell of land) {
      corners(ways.length, corner, turn).forEach(([x, z], i) => {
        const name = nameOf(cell, i);
        const joint = joints.get(name) ?? { point: /** @type {Flat} */ ([cell.x + x, cell.z + z]), next: [], plots: 0 };
        joint.plots++;
        joints.set(name, joint);
      });
    }
    for (const cell of land) {
      this.around(cell).forEach((other, side) => {
        if (other && joined(cell, other)) return;
        const [a, b] = [nameOf(cell, (side + ways.length - 1) % ways.length), nameOf(cell, side)];
        joints.get(a)?.next.push(b);
        joints.get(b)?.next.push(a);
      });
    }

    const cameFrom = new Map([[nameOf(target, 0), '']]);
    const start = from && nameOf(from, 0);
    for (const name of cameFrom.keys()) {
      const joint = joints.get(name);
      if (!joint) break;
      const outside = !start && joint.plots < plotsAtJoint ? this.#outside(joint.point, land) : undefined;
      if (outside || name === start) {
        /** @type {Flat[]} */
        const way = outside ? [outside] : [];
        for (let at = name; at; at = cameFrom.get(at) ?? '') way.push(joints.get(at)?.point ?? [0, 0]);
        return way;
      }
      for (const next of joint.next) if (!cameFrom.has(next)) cameFrom.set(next, name);
    }
    const [x, z] = this.frontOf(target);
    return [from ? this.frontOf(from) : [x + OUTSIDE, z + OUTSIDE], [x, z]];
  }

  /** A spot far outside that can be reached in a straight line from the coast, if there is one. @param {Flat} from @param {Cell[]} land @returns {Flat | undefined} */
  #outside([x, z], land) {
    const away = Math.atan2(z, x);
    for (const turn of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
      const [dx, dz] = [Math.cos(away + turn), Math.sin(away + turn)];
      const free = land.every((cell) => {
        const along = Math.max(0, (cell.x - x) * dx + (cell.z - z) * dz);
        return Math.hypot(x + dx * along - cell.x, z + dz * along - cell.z) > this.shape.corner * 0.95;
      });
      if (free) return [x + dx * OUTSIDE, z + dz * OUTSIDE];
    }
    return undefined;
  }
}
