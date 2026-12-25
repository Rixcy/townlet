import { HALL } from './architect.js';
import { beside, clamp } from './maths.js';
import { Ride } from './ride.js';
import { Scenery } from './scenery.js';

/** @typedef {import('./layout.js').Cell} Cell */
/** @typedef {import('./maths.js').Flat} Flat */

const SPEED = 6.8;
/** Where they stand around what they take down. */
const spots = [100, 48, -6].map((degrees) => beside([HALL[0], HALL[2]], degrees, 2.9));

/** The crew that comes when a place is gone: a wagon and three workers who take the plot down. */
export class Clearers {
  /** @type {Cell | null} where the wagon is parked */ at = null;
  /** @type {Ride | null} */ #ride = null;
  /** @type {Cell | null} */ #site = null;

  /**
   * @param {object} town
   * @param {import('./stage.js').Stage} town.stage @param {import('./architect.js').Architect} town.architect
   * @param {import('./figures.js').Figures} town.figures @param {import('./layout.js').Layout} town.layout
   */
  constructor({ stage, architect, figures, layout }) {
    this.layout = layout;
    this.architect = architect;
    this.flies = architect.world.travel.wagon === 'air';
    this.wagon = new Scenery(stage);
    this.wagon.group.visible = false;
    stage.scene.add(this.wagon.group);
    this.workers = spots.map(() => figures.add('clearer', { size: 0 }));
    this.load('nothing');
  }

  /** @param {import('./world.js').Info['cargo']} cargo */
  load(cargo) {
    this.wagon.show(this.architect.draw('wagon', { cargo }, { seed: 'wagon' }), { seconds: this.wagon.group.visible ? 0.8 : 0 });
  }

  /** Sets off to a plot, from outside or from the plot it is at. @param {Cell} cell @returns {number} how many seconds it takes */
  go(cell) {
    const seconds = this.#setOff(this.#way(cell, this.at ?? undefined), { comes: !this.at });
    this.at = cell;
    return seconds;
  }

  /** Goes home. */
  leave() {
    if (!this.at) return;
    this.#setOff(this.#way(this.at).reverse(), { goes: true });
    this.at = null;
  }

  /** Is gone at once, without going home. */
  clear() {
    this.at = this.#ride = this.#site = null;
    this.wagon.group.visible = false;
  }

  /** Sends the workers to a plot, or back to the wagon. @param {Cell | null} cell */
  send(cell) {
    this.#site = cell;
  }

  /** @param {number} dt @param {number} now */
  tick(dt, now) {
    const { group } = this.wagon;
    this.wagon.tick(dt, now);
    this.#ride?.tick(dt, group);
    if (this.#ride?.done) {
      group.visible = !this.#ride.manner.goes;
      this.#ride = null;
    }
    this.workers.forEach((worker, i) => {
      const [sx, sz] = spots[i];
      const site = this.#site;
      const [x, z] = site ? [site.x + sx, site.z + sz] : [group.position.x, group.position.z];
      const [dx, dz] = [x - worker.x, z - worker.z];
      const away = Math.hypot(dx, dz);
      const walking = away > 0.15;
      const step = Math.min(1, (dt * (2.6 + i * 0.35)) / (away || 1));
      worker.x += dx * step;
      worker.z += dz * step;
      worker.y = walking ? Math.abs(Math.sin(now * 8 + i)) * 0.12 : 0;
      worker.turn = walking ? Math.atan2(dx, dz) : site ? Math.atan2(site.x + HALL[0] - x, site.z + HALL[2] - z) : worker.turn;
      worker.tilt = site && !walking ? Math.max(0, Math.sin(now * 7 + i * 2)) * 0.4 : 0;
      worker.size = clamp(worker.size + (site ? dt * 4 : walking ? 0 : -dt * 4));
      if (!site && worker.size === 0) [worker.x, worker.z] = [x, z];
    });
  }

  dispose() {
    this.wagon.dispose();
  }

  /** The way to the front of a plot, from outside or from another plot. @param {Cell} to @param {Cell} [from] @returns {Flat[]} */
  #way(to, from) {
    if (!this.flies) return this.layout.way(to, from);
    const [x, z] = this.layout.frontOf(to);
    return [from ? this.layout.frontOf(from) : [x + 24, z - 14], [x, z]];
  }

  /** @param {Flat[]} points @param {{ comes?: boolean, goes?: boolean }} how @returns {number} seconds */
  #setOff(points, how) {
    this.#ride = new Ride(points, { ...how, speed: SPEED, seconds: [1.6, 5.5], eased: true, height: this.flies ? 5 : 0 });
    this.wagon.group.visible = true;
    return this.#ride.seconds;
  }
}
