import { smooth } from './maths.js';

/** @typedef {import('./maths.js').Flat} Flat */

/** Corners are rounded by looking this far ahead and behind. */
const ROUND = 1;
/** Riders fade in and out over this much of their way, out where the haze is. */
const FADE = 9;

/**
 * @typedef {object} Manner how to ride
 * @property {number} speed
 * @property {[number, number]} [seconds] the shortest and the longest a ride may take
 * @property {boolean} [eased] starts and stops gently
 * @property {boolean} [comes] appears out of the haze
 * @property {boolean} [goes] disappears into the haze
 * @property {number} [height] how high it flies halfway
 */

/** A ride along a way through town. It moves a group and turns it to where it is going. */
export class Ride {
  #passed = 0;

  /** @param {Flat[]} points @param {Manner} manner */
  constructor(points, manner) {
    this.manner = manner;
    this.legs = points.slice(1).map((to, i) => ({ from: points[i], to, length: Math.hypot(to[0] - points[i][0], to[1] - points[i][1]) }));
    this.length = this.legs.reduce((sum, leg) => sum + leg.length, 0);
    const [least, most] = manner.seconds ?? [0, Infinity];
    this.seconds = Math.min(most, Math.max(least, this.length / manner.speed, 0.01));
  }

  get done() {
    return this.#passed >= this.seconds;
  }

  /** @param {number} dt @param {import('three').Object3D} group */
  tick(dt, group) {
    this.#passed = Math.min(this.seconds, this.#passed + dt);
    const { eased, comes, goes, height = 0 } = this.manner;
    const time = this.#passed / this.seconds;
    const far = (eased ? smooth(time) : time) * this.length;
    const [[ax, az], [bx, bz]] = [this.#at(far - ROUND), this.#at(far + ROUND)];
    group.position.set((ax + bx) / 2, height * Math.sin(time * Math.PI), (az + bz) / 2);
    if (Math.hypot(bx - ax, bz - az) > 0.1) group.rotation.y = Math.atan2(bx - ax, bz - az);
    const seen = Math.min(1, comes ? far / FADE : 1, goes ? (this.length - far) / FADE : 1);
    group.scale.setScalar(Math.max(0.001, seen));
  }

  /** @param {number} far @returns {Flat} */
  #at(far) {
    let left = Math.min(this.length, Math.max(0, far));
    for (const { from, to, length } of this.legs) {
      if (left <= length) {
        const share = left / (length || 1);
        return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
      }
      left -= length;
    }
    return this.legs[this.legs.length - 1].to;
  }
}
