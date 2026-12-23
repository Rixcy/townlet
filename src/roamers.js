import { Ride } from './ride.js';
import { Scenery } from './scenery.js';

/** @typedef {import('./maths.js').Flat} Flat */

const SPEED = 1.5;
/** Somebody new sets off about this often, in seconds. */
const OFTEN = 26;
const MOST = 3;

/** Boats, balloons or birds that pass by now and then, so there is life in town even when nothing happens. */
export class Roamers {
  /** @type {{ scenery: Scenery, ride: Ride }[]} */ #out = [];
  #wait = 0;
  #count = 0;

  /**
   * @param {object} town
   * @param {import('./stage.js').Stage} town.stage @param {import('./architect.js').Architect} town.architect
   * @param {import('./layout.js').Layout} town.layout
   */
  constructor(town) {
    this.town = town;
  }

  /** @param {number} dt @param {number} now */
  tick(dt, now) {
    this.#wait -= dt;
    if (this.#wait <= 0 && this.#out.length < MOST) {
      // The first one is already half way when the curtain opens.
      this.#send(this.#count ? 0 : 0.42);
      this.#wait = OFTEN * (0.7 + Math.random() * 0.6);
    }
    this.#out = this.#out.filter((roamer) => {
      roamer.ride.tick(dt, roamer.scenery.group);
      roamer.scenery.group.position.y += Math.sin(now * 1.3) * 0.04;
      roamer.scenery.tick(dt, now);
      if (roamer.ride.done) roamer.scenery.dispose();
      return !roamer.ride.done;
    });
  }

  dispose() {
    for (const { scenery } of this.#out) scenery.dispose();
    this.#out = [];
  }

  /** @param {number} share how much of the way is already behind it */
  #send(share) {
    const { stage, architect } = this.town;
    const index = this.#count++;
    const scenery = new Scenery(stage);
    scenery.show(architect.draw('roamer', { index }, { seed: `roamer ${index}` }));
    stage.scene.add(scenery.group);
    const flies = architect.world.travel.roamer === 'air';
    const ride = new Ride(flies ? this.#over(stage.reach) : this.#through(), { speed: SPEED, comes: true, goes: true, height: flies ? 7 : 0 });
    ride.tick(ride.seconds * share, scenery.group);
    this.#out.push({ scenery, ride });
  }

  /** In on one side, along the strips between plots, and out on another. @returns {Flat[]} */
  #through() {
    const { layout } = this.town;
    const [first, second] = [0, 1].map(() => layout.used[Math.floor(Math.random() * layout.used.length)]);
    const [come, go] = [layout.way(first), layout.way(second).reverse()];
    return first === second ? [...come, ...go.slice(1)] : [...come, ...layout.way(second, first).slice(1), ...go.slice(1)];
  }

  /** Straight across. @param {number} reach @returns {Flat[]} */
  #over(reach) {
    const [angle, aside] = [Math.random() * Math.PI * 2, (Math.random() - 0.5) * reach];
    const [x, z, far] = [Math.cos(angle), Math.sin(angle), reach + 20];
    return [[x * far - z * aside, z * far + x * aside], [-x * far - z * aside, -z * far + x * aside]];
  }
}
