/**
 * The one who looks at the town. They stand further back as it grows, stroll a little to and fro,
 * and lean towards whatever happens. Drag or scroll to look around; after a while they wander back.
 */

/** @typedef {import('./layout.js').Cell} Cell */

/** How steeply they look down, in radians: from beside the town, and from straight above it. */
const STEEP = 0.72;
const STEEPEST = Math.PI / 2;
/** Half a plot, more room in front of it for its label and the wagon, and room above it for a tall hall. */
const EDGE = 6.4;
const APRON = 8.4;
const TALL = 3.4;
const NEAREST = 5;
const PATIENCE = 14;

/** The ground as the screen sees it: across, and towards the viewer. @param {number} x @param {number} z */
const flat = (x, z) => /** @type {[number, number]} */ ([(x - z) / Math.SQRT2, (x + z) / Math.SQRT2]);
/** @param {number} across @param {number} near */
const ground = (across, near) => ({ x: (across + near) / Math.SQRT2, z: (near - across) / Math.SQRT2 });

/** Closes a gap by the same share every second, whatever the frame rate. */
const ease = (from, to, dt, seconds) => from + (to - from) * (1 - Math.exp(-dt / seconds));

export class Viewer {
  /** What fits the whole town. */
  #fit = { across: 0, near: 0, size: 18 };
  #now = { across: 0, near: 0, size: 18 };
  /** What the person at the screen asked for, on top of the rest. */
  #hand = { across: 0, near: 0, zoom: 1, idle: PATIENCE };
  #lean = { across: 0, near: 0, left: 0 };
  #aspect = 1;
  /** How much of the picture is covered on the right, from 0 to 1. A place that is picked goes in the middle of the rest. */
  aside = 0;
  /** @type {{ across: number, near: number } | null} */ #focus = null;
  #started = false;
  /** How far they have climbed, from beside the town (0) to straight above it (1). */
  #above = 0;

  /** How steeply they look down right now. */
  get #steep() {
    return STEEP + (STEEPEST - STEEP) * this.#above;
  }

  /** Stands where the whole town can be seen. @param {Cell[]} cells @param {number} aspect @param {number} above how far to climb, from 0 to 1 */
  fit(cells, aspect, above) {
    this.#aspect = aspect;
    // While they climb, the rest of the view has to keep up.
    if (above !== this.#above) this.#hand.idle = 0;
    this.#above = above;
    const [deep, tall] = [Math.sin(this.#steep), TALL * (1 - above)];
    const spots = cells.map(({ x, z }) => flat(x, z));
    const [left, right] = [Math.min(...spots.map(([a]) => a)) - EDGE, Math.max(...spots.map(([a]) => a)) + EDGE];
    const [far, near] = [Math.min(...spots.map(([, n]) => n)) - EDGE, Math.max(...spots.map(([, n]) => n)) + APRON];
    this.#fit = {
      across: (left + right) / 2,
      near: (far + near) / 2 - tall / deep / 2,
      size: Math.max(12.5, ((near - far) * deep + tall) / 2 + 0.6, (right - left) / 2 / aspect + 0.6),
    };
    if (!this.#started) Object.assign(this.#now, this.#fit);
    this.#started = true;
  }

  /** Goes straight to where the whole town can be seen, the next time that is worked out. */
  arrive() {
    this.#started = false;
    this.#lean.left = 0;
  }

  /** Glances at something that happens. @param {{ x: number, z: number }} spot */
  glance({ x, z }) {
    const [across, near] = flat(x, z);
    this.#lean = { across, near, left: 7 };
  }

  /** Stays with one place, or with none. @param {{ x: number, z: number } | null} spot */
  focus(spot) {
    if (!spot) this.#focus = null;
    else {
      const [across, near] = flat(spot.x, spot.z);
      this.#focus = { across, near };
    }
    this.#hand = { across: 0, near: 0, zoom: 1, idle: 0 };
  }

  /** Moves the view by hand. @param {number} dx pixels @param {number} dy pixels @param {number} height of the picture in pixels */
  drag(dx, dy, height) {
    const unit = (this.#now.size * 2) / height;
    const deep = Math.sin(this.#steep);
    const most = this.#fit.size * 1.6;
    const hold = (v) => Math.min(most, Math.max(-most, v));
    this.#hand.across = hold(this.#hand.across - dx * unit);
    this.#hand.near = hold(this.#hand.near - (dy * unit) / deep);
    this.#hand.idle = 0;
    // The picture has to stick to the pointer, so this part does not ease.
    this.#now.across -= dx * unit;
    this.#now.near -= (dy * unit) / deep;
  }

  /** @param {number} by above 1 goes closer */
  zoom(by) {
    this.#hand.zoom = Math.min(this.#fit.size / NEAREST, Math.max(0.6, this.#hand.zoom * by));
    this.#hand.idle = 0;
  }

  /**
   * @param {number} dt @param {number} now @param {boolean} still no strolling, and no waiting to arrive
   * @returns {import('./stage.js').Framing}
   */
  tick(dt, now, still) {
    const hand = this.#hand;
    hand.idle += dt;
    if (hand.idle > PATIENCE && !this.#focus) {
      hand.across = ease(hand.across, 0, dt, 2.5);
      hand.near = ease(hand.near, 0, dt, 2.5);
      hand.zoom = ease(hand.zoom, 1, dt, 2.5);
    }
    this.#lean.left -= dt;

    let { across, near, size } = this.#fit;
    if (this.#focus) {
      size = Math.min(size, 9.5);
      // On a phone the panel covers everything, so there is no rest.
      across = this.#focus.across + (this.aside < 0.8 ? this.aside * size * this.#aspect : 0);
      near = this.#focus.near - 1.5 * (1 - this.#above);
    } else if (this.#lean.left > 0 && !still) {
      across += (this.#lean.across - across) * 0.14;
      near += (this.#lean.near - near) * 0.14;
      size *= 0.97;
    }
    const target = { across: across + hand.across, near: near + hand.near, size: size / hand.zoom };
    const pace = still ? 0.001 : this.#focus || hand.idle < 1 ? 0.45 : 2.6;
    for (const key of /** @type {const} */ (['across', 'near', 'size'])) this.#now[key] = ease(this.#now[key], target[key], dt, pace);

    const stroll = still ? 0 : this.#now.size * 0.022;
    return {
      ...ground(this.#now.across + Math.sin(now * 0.053) * stroll, this.#now.near + Math.sin(now * 0.037 + 2) * stroll),
      size: this.#now.size,
      turn: still ? 0 : Math.sin(now * 0.031) * 0.09 * (1 - this.#above),
      steep: this.#steep,
      above: this.#above,
    };
  }
}
