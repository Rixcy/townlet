import { Group, Matrix4, Mesh } from 'three';
import { ALWAYS, bake, bakeLamps } from './bake.js';
import { blank } from './kit.js';
import { clamp, smooth } from './maths.js';
import { LAMPS } from './stage.js';

/** @typedef {import('./kit.js').Drawing} Drawing */
/** @typedef {import('./kit.js').Mover} Mover */
/** @typedef {import('./bake.js').Life} Life */

/** How long one piece takes to land, or to leave. */
const LAND = 0.5;

/**
 * @typedef {object} Change how to get from one drawing to the next
 * @property {number} [seconds] how long it takes; 0 is at once
 * @property {boolean} [tumble] pieces that leave fall over instead of lifting off
 */

/**
 * A drawing that stands in the town. Give it another drawing and it works out what is new and what
 * is gone: new pieces drop into place in the order they were drawn, old ones leave from the top.
 */
export class Scenery {
  /** @type {Drawing} */ #drawing = blank();
  /** @type {Mesh[]} */ #meshes = [];
  /** @type {Map<string, Moving>} */ #movers = new Map();
  /** @type {import('./materials.js').ChangingSet | null} */ #changing = null;
  #left = 0;

  /** @param {import('./stage.js').Stage} stage */
  constructor(stage) {
    this.stage = stage;
    this.group = new Group();
  }

  /** Whether pieces are still coming or going. */
  get busy() {
    return this.#changing !== null;
  }

  /** @param {Drawing} drawing @param {Change} [change] */
  show(drawing, { seconds = 0, tumble = false } = {}) {
    this.#settle();
    const before = this.#drawing;
    this.#drawing = drawing;
    const pieces = compare(before.pieces, drawing.pieces);
    const lamps = compare(before.lamps, drawing.lamps);
    this.#showMovers(drawing.movers, seconds);
    if (!pieces.gone.length && !pieces.come.length && !lamps.gone.length && !lamps.come.length) return;
    if (!seconds) return this.#build(this.stage.materials.settled);

    this.#changing = this.stage.materials.borrow();
    this.#changing.clock.value = 0;
    this.#changing.tumble.value = tumble ? 1 : 0;
    // Old pieces leave first, and the first new ones already land while the last old ones go.
    const leave = pieces.gone.length ? seconds * (pieces.come.length ? 0.45 : 1) : 0;
    const lives = new Map([
      ...spread(pieces.gone.reverse(), 0, leave - LAND, 'leaves'),
      ...spread(pieces.come, leave * 0.75, seconds - LAND, 'enters'),
    ]);
    /** @type {Map<import('./kit.js').Lamp, Life>} */
    const lampLives = new Map();
    for (const lamp of lamps.gone) lampLives.set(lamp, { ...ALWAYS, leaves: 0 });
    for (const lamp of lamps.come) lampLives.set(lamp, { ...ALWAYS, enters: seconds * 0.6 });
    this.#build(this.#changing, [...pieces.gone, ...drawing.pieces], lives, [...lamps.gone, ...drawing.lamps], lampLives);
    this.#left = seconds + (tumble ? 0.6 : 0.1);
  }

  /** @param {number} dt seconds since the last frame @param {number} now the town's clock */
  tick(dt, now) {
    if (this.#changing) {
      this.#changing.clock.value += dt;
      this.#left -= dt;
      if (this.#left <= 0) this.#settle();
    }
    for (const [key, mover] of this.#movers) {
      mover.tick(dt, now);
      if (mover.gone) {
        mover.dispose();
        this.#movers.delete(key);
      }
    }
  }

  /** Ends a change that is still going on, as if it had finished. */
  #settle() {
    if (!this.#changing) return;
    this.#build(this.stage.materials.settled);
    this.stage.materials.giveBack(this.#changing);
    this.#changing = null;
  }

  /** @param {Mover[]} movers @param {number} seconds */
  #showMovers(movers, seconds) {
    const wanted = new Map(movers.map((mover) => [mover.key, mover]));
    for (const [key, moving] of this.#movers) {
      if (wanted.has(key)) moving.stay();
      else moving.leave(seconds);
    }
    for (const [key, mover] of wanted) {
      if (this.#movers.has(key)) continue;
      const moving = new Moving(this.stage, mover, seconds);
      this.group.add(moving.group);
      this.#movers.set(key, moving);
    }
  }

  /**
   * @param {import('./materials.js').MaterialSet} materials
   * @param {Drawing['pieces']} [pieces] @param {Map<import('./kit.js').Piece, Life>} [lives]
   * @param {Drawing['lamps']} [lamps] @param {Map<import('./kit.js').Lamp, Life>} [lampLives]
   */
  #build(materials, pieces = this.#drawing.pieces, lives, lamps = this.#drawing.lamps, lampLives) {
    this.#clear();
    for (const layer of /** @type {const} */ (['solid', 'clear', 'shine'])) {
      const some = pieces.filter((piece) => piece.layer === layer);
      if (!some.length) continue;
      const mesh = new Mesh(bake(some, lives), materials[layer]);
      if (layer === 'solid') {
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.customDepthMaterial = materials.depth;
      } else {
        mesh.renderOrder = layer === 'clear' ? 1 : 2;
        mesh.frustumCulled = layer !== 'shine';
      }
      this.#add(mesh);
    }
    if (lamps.length) {
      const mesh = new Mesh(bakeLamps(lamps, lampLives), materials.lamp);
      mesh.layers.set(LAMPS);
      mesh.frustumCulled = false;
      this.#add(mesh);
    }
  }

  /** @param {Mesh} mesh */
  #add(mesh) {
    this.#meshes.push(mesh);
    this.group.add(mesh);
  }

  #clear() {
    for (const mesh of this.#meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.#meshes = [];
  }

  dispose() {
    this.#clear();
    if (this.#changing) this.stage.materials.giveBack(this.#changing);
    this.#changing = null;
    for (const mover of this.#movers.values()) mover.dispose();
    this.#movers.clear();
    this.group.removeFromParent();
  }
}

/** A group that code moves. It grows into place, and shrinks away when it is no longer drawn. */
class Moving {
  /** @param {import('./stage.js').Stage} stage @param {Mover} mover @param {number} seconds */
  constructor(stage, mover, seconds) {
    this.mover = mover;
    this.scenery = new Scenery(stage);
    this.scenery.show(mover.drawing);
    this.group = new Group();
    this.rest = new Matrix4().fromArray(mover.matrix);
    this.group.matrixAutoUpdate = false;
    this.group.add(this.scenery.group);
    this.size = seconds ? 0 : 1;
    this.wait = seconds * 0.7;
    this.to = 1;
    this.stuck = false;
    this.#place();
  }

  get gone() {
    return this.to === 0 && this.size === 0;
  }

  stay() {
    this.to = 1;
  }

  /** @param {number} seconds */
  leave(seconds) {
    this.to = 0;
    this.wait = 0;
    if (!seconds) this.size = 0;
  }

  /** @param {number} dt @param {number} now */
  tick(dt, now) {
    if (this.wait > 0) this.wait -= dt;
    else if (this.size !== this.to) {
      this.size = clamp(this.size + Math.sign(this.to - this.size) * dt * 2.4);
      this.#place();
    }
    this.#animate(now);
    this.scenery.tick(dt, now);
  }

  /** Whatever a world does wrong, the rest of the town keeps moving. @param {number} now */
  #animate(now) {
    if (this.stuck) return;
    try {
      this.mover.animate(this.scenery.group, now + this.mover.phase);
    } catch (error) {
      this.stuck = true;
      console.warn('Townlet: something that a world moves by itself has stopped.', error);
    }
  }

  #place() {
    // Never quite nothing, because a matrix without size cannot turn normals.
    const eased = Math.max(0.001, smooth(this.size));
    this.group.matrix.copy(this.rest).multiply(new Matrix4().makeScale(eased, eased, eased));
    this.group.matrixWorldNeedsUpdate = true;
  }

  dispose() {
    this.scenery.dispose();
    this.group.removeFromParent();
  }
}

/**
 * What came and what went between two lists, by key. Equal keys pair up one by one.
 * @template {{ key: string }} T
 * @param {T[]} before @param {T[]} after
 * @returns {{ gone: T[], come: T[] }}
 */
function compare(before, after) {
  /** @type {Map<string, number>} */
  const spare = new Map();
  for (const { key } of before) spare.set(key, (spare.get(key) ?? 0) + 1);
  const come = after.filter(({ key }) => {
    const count = spare.get(key) ?? 0;
    if (count) spare.set(key, count - 1);
    return !count;
  });
  const gone = before.filter(({ key }) => {
    const count = spare.get(key) ?? 0;
    if (count) spare.set(key, count - 1);
    return count;
  });
  return { gone, come };
}

/**
 * Gives pieces their turn, one after the other. Pieces that stand on the same spot, like the parts
 * of a tree, move together.
 * @param {import('./kit.js').Piece[]} pieces @param {number} from @param {number} to @param {keyof Life} what
 * @returns {[import('./kit.js').Piece, Life][]}
 */
function spread(pieces, from, to, what) {
  const spots = new Map();
  for (const { pivot } of pieces) if (!spots.has(pivot.join())) spots.set(pivot.join(), spots.size);
  const step = Math.max(0, to - from) / Math.max(1, spots.size - 1);
  return pieces.map((piece) => [piece, { ...ALWAYS, [what]: from + step * spots.get(piece.pivot.join()) }]);
}
