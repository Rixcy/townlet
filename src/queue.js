/**
 * The calm in the town. Changes wait here and play one at a time.
 *
 * A place waits in line only once, however often it changes, and is shown the way it is when its
 * turn comes. The most urgent goes first. When the line gets long everything speeds up a little, and
 * when it gets too long the least urgent changes simply happen, so the town never lags far behind.
 */

/**
 * A scene is a generator that yields how many seconds to wait before it goes on.
 * @typedef {Generator<number, void>} Scene
 */

/** @typedef {{ key: string, urgency: number }} Turn */

const PAUSE = 0.45;
const PATIENCE = 7;

export class Queue {
  /** @type {Turn[]} */ #line = [];
  /** @type {Scene | null} */ #scene = null;
  #wait = 0;

  /**
   * @param {object} stage
   * @param {(key: string) => Scene | null} stage.play starts the scene for a change, if there is anything to see
   * @param {(key: string) => void} stage.settle shows a change without a scene
   */
  constructor({ play, settle }) {
    this.play = play;
    this.settle = settle;
  }

  /** How many changes are waiting. */
  get length() {
    return this.#line.length;
  }

  /** Whether a scene is playing. */
  get busy() {
    return this.#scene !== null;
  }

  /** How fast scenes should go: 1 is normal. */
  get pace() {
    return Math.min(2, 1 + Math.max(0, this.#line.length - 2) * 0.17);
  }

  /** @param {string} key @param {number} [urgency] */
  add(key, urgency = 0) {
    const waiting = this.#line.find((turn) => turn.key === key);
    if (waiting) waiting.urgency = urgency;
    else this.#line.push({ key, urgency });
  }

  /** @param {number} dt seconds that passed, already at the right pace */
  tick(dt) {
    while (this.#line.length > PATIENCE) this.settle(this.#take((a, b) => (b.urgency < a.urgency ? b : a)));
    this.#wait -= dt;
    while (this.#wait <= 0) {
      if (this.#scene) {
        const step = this.#scene.next();
        if (!step.done) {
          this.#wait += step.value;
          continue;
        }
        this.#scene = null;
        this.#wait = PAUSE;
        return;
      }
      if (!this.#line.length) {
        this.#wait = 0;
        return;
      }
      this.#scene = this.play(this.#take((a, b) => (b.urgency > a.urgency ? b : a)));
    }
  }

  /** Lets everything that waits happen at once, and ends the scene that is playing. */
  flush() {
    if (this.#scene) for (const _ of this.#scene);
    this.#scene = null;
    this.#wait = 0;
    while (this.#line.length) this.settle(this.#take((a) => a));
  }

  /** Takes one turn out of the line. @param {(best: Turn, next: Turn) => Turn} choose */
  #take(choose) {
    const turn = this.#line.reduce(choose);
    this.#line.splice(this.#line.indexOf(turn), 1);
    return turn.key;
  }
}
