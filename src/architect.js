import { blank, Kit } from './kit.js';
import { distanceTo, SHAPES } from './layout.js';
import { beside } from './maths.js';
import { hash, randomFrom } from './random.js';
import { cove } from './worlds/cove.js';

/** @typedef {import('./kit.js').Drawing} Drawing */
/** @typedef {import('./kit.js').Placement} Placement */
/** @typedef {import('./layout.js').Cell} Cell */
/** @typedef {import('./world.js').Info} Info */
/** @typedef {import('./ledger.js').Place} Place */

/** Where things stand on a plot. The front of the plot, towards the viewer, is +x and +z. */
export const HALL = /** @type {const} */ ([-0.8, 0, -0.8]);
const TOWER = around(-45, 3.5);
export const SIGNAL = around(131, 3.45);
/** How many of the crew get a home. The others share. */
export const HOMES = 6;
export const homeAt = (/** @type {number} */ index) => around(-14 + index * 22, 3.55);

/** Parts that do not stand where the hall does. */
const elsewhere = { tower: TOWER, signal: SIGNAL };

/** A spot on a plot, this far from its middle. @param {number} degrees @param {number} far @returns {import('./maths.js').Point} */
function around(degrees, far) {
  const [x, z] = beside([0, 0], degrees, far);
  return [x, 0, z];
}

/** Decides what stands on a plot, and has the world's parts draw it. */
export class Architect {
  #warned = new Set();

  /** @param {import('./world.js').World} world @param {import('./palette.js').Palette} palette */
  constructor(world, palette) {
    this.world = world;
    this.parts = { ...cove.parts, ...world.parts };
    this.shape = SHAPES[world.shape];
    this.setting = {
      slot: palette.slot.bind(palette),
      outline: this.shape.outline,
      part: (/** @type {Kit} */ kit, /** @type {string} */ name, /** @type {object} */ info) => {
        this.parts[name]?.(kit, /** @type {Info} */ (info));
      },
    };
  }

  /**
   * Draws one part. A part that throws is drawn the way the default world does it, so one mistake
   * in a world never empties the town.
   * @param {string} name @param {Partial<Info>} info
   * @param {{ seed?: string, place?: Placement, choose?: import('./kit.js').Choose, ghost?: string }} [where] `ghost` draws only a plan of it, in this colour
   * @returns {Drawing}
   */
  draw(name, info, { seed = '', place = {}, choose = (list, count) => hash(`${seed}/${list}`) % count, ghost } = {}) {
    for (const parts of [this.parts, cove.parts]) {
      const kit = new Kit(this.setting, `${seed}:${name}`, choose);
      const paint = () => parts[name](kit, /** @type {Info} */ (info));
      try {
        kit.group(place, () => (ghost ? kit.ghost(ghost, paint) : paint()));
        return kit.drawing;
      } catch (error) {
        if (!this.#warned.has(name)) console.warn(`Townlet: the world "${this.world.id}" could not draw its "${name}".`, error);
        this.#warned.add(name);
      }
    }
    return blank();
  }

  /** Draws something that is no part of a world, such as a speck of dust. @param {(kit: Kit) => void} draw @returns {Drawing} */
  sketch(draw) {
    const kit = new Kit(this.setting, 'sketch');
    draw(kit);
    return kit.drawing;
  }

  /**
   * Everything on one plot.
   * @param {Cell} cell
   * @param {object} what
   * @param {Place} [what.place] who lives here
   * @param {boolean} [what.bare] nobody lives here any more, but nothing has grown back yet
   * @param {Cell} [what.bridge] the plot its bridge leads to
   * @param {{ id: string }[]} [what.keepsakes] only for the middle of town
   * @param {number} [what.done] how many places have finished, for the middle of town
   * @returns {Drawing}
   */
  plot(cell, { place, bare = false, bridge, keepsakes = [], done = 0 }) {
    const built = bare || place !== undefined;
    const drawings = [this.draw('ground', { wild: !built }, { seed: `${cell.q},${cell.r}` })];
    if (bridge) drawings.push(this.#bridge(cell, bridge));
    if (cell.index === 0) drawings.push(...this.#middle(keepsakes, done));
    else drawings.push(...(place ? this.#place(place) : []), ...this.#wild(cell, built));
    return {
      pieces: drawings.flatMap((drawing) => drawing.pieces),
      lamps: drawings.flatMap((drawing) => drawing.lamps),
      movers: drawings.flatMap((drawing) => drawing.movers),
    };
  }

  /** @param {Place} place */
  #place({ id, name, state, rule, level, crew }) {
    const seed = `place ${id}`;
    const info = { name, state, level: Math.max(1, level), busy: crew.some((member) => member.awake) };
    const drawings = rule.shows.map((part) => {
      const place = { at: /** @type {[number, number, number]} */ ([...(elsewhere[part] ?? HALL)]) };
      // The plan is the hall that will stand here, drawn as a plan of itself.
      if (part === 'plan') return this.draw('hall', { ...info, level: 3, busy: false }, { seed, place, ghost: 'planning' });
      return this.draw(part, info, { seed, place });
    });
    crew.slice(0, HOMES).forEach((member, index) => {
      const turn = Math.PI / 4 + ((hash(member.id) % 100) / 100 - 0.5) * 0.9;
      drawings.push(this.draw('home', { index, awake: member.awake }, {
        seed: `${seed} home ${member.id}`,
        place: { at: homeAt(index), turn },
        choose: (list, count) => (list === 'crew' ? index : hash(`${seed}/${list}`)) % count,
      }));
    });
    return drawings;
  }

  /** @param {{ id: string }[]} keepsakes @param {number} done */
  #middle(keepsakes, done) {
    const drawings = [this.draw('landmark', { done }, { seed: 'landmark' })];
    keepsakes.forEach(({ id }, i) => {
      // They fill the front first, where they can be seen, then go round the back.
      const angle = 45 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 27;
      drawings.push(this.draw('keepsake', { index: i }, {
        seed: `place ${id}`, place: { at: around(angle, 3.65), turn: Math.PI / 4 + (hash(id) % 7) * 0.09 - 0.27, scale: 1.4 },
      }));
    });
    return drawings;
  }

  /** @param {Cell} from @param {Cell} to */
  #bridge(from, to) {
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const far = Math.hypot(dx, dz);
    const [ux, uz] = [dx / far, dz / far];
    const reach = -distanceTo(this.shape.outline)(0, 0);
    return this.draw('bridge', { length: far - reach * 2 }, {
      seed: `bridge ${from.index}`,
      place: { at: [ux * reach, 0, uz * reach], turn: Math.atan2(ux, uz) },
    });
  }

  /** Trees, ponds and rocks. Built-up plots keep the ones around their edge. @param {Cell} cell @param {boolean} built */
  #wild(cell, built) {
    const seed = `wild ${cell.q},${cell.r}`;
    const random = randomFrom(seed);
    const edge = distanceTo(this.shape.outline);
    /** @type {{ x: number, z: number, room: number }[]} */
    const spots = [];
    if (random() < 0.7) spots.push({ x: random() * 1.6 - 0.8, z: random() * 1.6 - 0.8, room: 2.4 });
    for (let tries = 0; tries < 60 && spots.length < 9; tries++) {
      const [angle, far] = [random() * Math.PI * 2, 1 + Math.sqrt(random()) * 4];
      const spot = { x: Math.cos(angle) * far, z: Math.sin(angle) * far, room: 0.7 + random() * 0.4 };
      const clear = spots.every((other) => Math.hypot(other.x - spot.x, other.z - spot.z) > other.room + spot.room * 0.8);
      if (clear && edge(spot.x, spot.z) < -0.55) spots.push(spot);
    }
    return spots
      .filter(({ x, z, room }) => !built || (room < 1.5 && x + z < 1.6 && Math.hypot(x - HALL[0], z - HALL[2]) > 3))
      .map(({ x, z, room }) => this.draw('wild', { room }, { seed: `${seed}/${x.toFixed(2)}`, place: { at: [x, 0, z], turn: x * 9 } }));
  }
}
