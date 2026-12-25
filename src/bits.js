/** Dust, confetti and fireworks: small things that fly off when something happens. */

/** @typedef {import('./figures.js').Figure} Figure */

/**
 * @typedef {object} Bit
 * @property {Figure} figure
 * @property {[number, number, number]} speed
 * @property {number} age @property {number} life @property {number} size
 * @property {number} fall how hard it is pulled down
 */

/** More than this at once would not look calm. */
const MOST = 260;
const spread = (/** @type {number} */ by) => (Math.random() - 0.5) * 2 * by;

export class Bits {
  /** @type {Bit[]} */ #bits = [];

  /**
   * @param {import('./figures.js').Figures} figures
   * @param {import('./architect.js').Architect} architect @param {import('./palette.js').Palette} palette
   */
  constructor(figures, architect, palette) {
    this.figures = figures;
    this.color = (/** @type {string} */ name, i = 0) => palette.slot(name, () => i);
    figures.learn('puff', architect.sketch((kit) => kit.ball('crew', 0.5, [0, 0, 0], { detail: 1 })), false);
    figures.learn('chip', architect.sketch((kit) => kit.box('crew', [0.2, 0.03, 0.13])), false);
    figures.learn('spark', architect.sketch((kit) => kit.ball('crew', 0.11, [0, 0, 0], { detail: 0, glow: 1 })), false);
  }

  /** A ring of dust around a spot. @param {number} x @param {number} z @param {number} [count] @param {number} [wide] */
  dust(x, z, count = 16, wide = 2.6) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + spread(0.2);
      const out = 0.9 + Math.random() * 1.2;
      this.#add('puff', i % 3 ? 'path' : 'smoke', 0, [x + Math.cos(angle) * wide, 0.2, z + Math.sin(angle) * wide], {
        speed: [Math.cos(angle) * out, 0.5 + Math.random() * 0.5, Math.sin(angle) * out], life: 1.1 + Math.random() * 0.8, size: 0.5 + Math.random() * 0.55, fall: 0,
      });
    }
  }

  /** Confetti by day, fireworks by night. @param {number} x @param {number} z @param {boolean} night */
  celebrate(x, z, night) {
    const tint = Math.floor(Math.random() * 6);
    const count = night ? 44 : 60;
    for (let i = 0; i < count; i++) {
      const [turn, up] = [Math.random() * Math.PI * 2, night ? Math.acos(1 - 2 * Math.random()) : Math.random() * 0.5];
      const force = night ? 3.4 + Math.random() * 0.8 : 4 + Math.random() * 4;
      this.#add(night ? 'spark' : 'chip', 'crew', night ? tint + (i % 2) : i, [x, night ? 7.5 : 3.4, z], {
        speed: [Math.sin(up) * Math.cos(turn) * force, Math.cos(up) * force, Math.sin(up) * Math.sin(turn) * force],
        life: night ? 1.2 + Math.random() * 0.5 : 2.4 + Math.random() * 1.2, size: 1, fall: night ? 1.6 : 4.2,
      });
    }
  }

  clear() {
    for (const { figure } of this.#bits) this.figures.remove(figure);
    this.#bits = [];
  }

  /** @param {number} dt */
  tick(dt) {
    this.#bits = this.#bits.filter((bit) => {
      const { figure, speed } = bit;
      bit.age += dt;
      const share = bit.age / bit.life;
      if (share >= 1 || figure.y < 0) {
        this.figures.remove(figure);
        return false;
      }
      const drag = Math.exp(-dt * 1.5);
      speed[1] -= bit.fall * dt;
      for (let i = 0; i < 3; i++) speed[i] *= drag;
      figure.x += speed[0] * dt;
      figure.y += speed[1] * dt;
      figure.z += speed[2] * dt;
      figure.turn += dt * 3;
      figure.tilt += dt * 4;
      figure.size = bit.size * Math.min(1, share * 6) * (1 - share * share);
      return true;
    });
  }

  /** @param {string} kind @param {string} color @param {number} tint @param {[number, number, number]} at @param {Omit<Bit, 'figure' | 'age'>} bit */
  #add(kind, color, tint, [x, y, z], bit) {
    if (this.#bits.length >= MOST) return;
    const figure = this.figures.add(kind, { color: this.color(color, tint), x, y, z, turn: Math.random() * 6, size: 0 });
    this.#bits.push({ figure, age: 0, ...bit });
  }
}
