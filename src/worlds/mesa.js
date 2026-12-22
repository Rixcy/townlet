import { defineWorld } from '../world.js';

/** Mesa: an adobe town on tables of red rock, with the desert between them and balloons overhead. */

/** @typedef {import('../kit.js').Kit} Kit */
/** @typedef {import('../kit.js').Point} Point */

const TURN = Math.PI / 2;
/** The desert lies this far below the rock. */
const SAND = -0.85;

/**
 * A block of adobe with a flat roof, a rim around it and the ends of its beams showing.
 * @param {Kit} kit @param {Point} at @param {Point} size @param {{ busy: boolean, door?: boolean, shade?: number }} look
 */
function adobe(kit, at, [w, h, d], { busy, door = false, shade = 1 }) {
  kit.group({ at }, () => {
    kit.box('wall', [w, h, d], [0, 0, 0], { round: 0.09, shade });
    kit.box('path', [w - 0.24, 0.05, d - 0.24], [0, h - 0.02, 0]);
    for (const [x, z, long, deep] of [[0, d / 2 - 0.09, w, 0.18], [w / 2 - 0.09, 0, 0.18, d], [0, 0.09 - d / 2, w, 0.18], [0.09 - w / 2, 0, 0.18, d]]) {
      kit.box('wall', [long, 0.2, deep], [x, h - 0.05, z], { round: 0.05, shade: shade * 1.05 });
    }
    for (const side of ['z', 'x']) {
      const [wide, deep] = side === 'z' ? [w, d / 2] : [d, w / 2];
      const count = Math.max(1, Math.round(wide / 0.85));
      kit.group({ turn: side === 'z' ? 0 : TURN }, () => {
        for (let i = 0; i < count; i++) {
          const x = (i - (count - 1) / 2) * (wide / count);
          kit.bar('beam', [x + 0.2, h - 0.3, deep - 0.05], [x + 0.2, h - 0.3, deep + 0.17], 0.09, { sides: 6 });
          if (door && side === 'z' && i === Math.floor(count / 2)) {
            kit.box('beam', [0.6, 0.08, 0.12], [x, 0.74, deep]);
            kit.box('door', [0.46, 0.74, 0.08], [x, 0, deep]);
          } else if (h > 0.7) {
            kit.box('stone', [0.38, 0.06, 0.12], [x, h * 0.36 - 0.05, deep], { shade: 1.1 });
            kit.window([0.26, 0.36], [x, h * 0.36, deep], { lit: busy });
          }
        }
      });
    }
  });
}

/** @param {Kit} kit @param {Point} at @param {number} radius @param {string} [color] */
function cupola(kit, [x, y, z], radius, color = 'roof') {
  kit.post('wall', [radius * 1.06, 0.2], [x, y, z], { sides: 12, shade: 1.05 });
  kit.dome(color, [radius, radius * 0.92], [x, y + 0.2, z], { sides: 12, detail: 4 });
  kit.post('ember', [0.03, 0.34], [x, y + 0.18 + radius * 0.92, z], { sides: 4 });
  kit.ball('ember', 0.09, [x, y + 0.4 + radius * 0.92, z], { detail: 0 });
}

/** A ladder against the front. @param {Kit} kit @param {Point} at @param {number} height @param {number} [turn] */
function ladder(kit, at, height, turn = 0) {
  kit.group({ at, turn, tilt: -0.24 }, () => {
    for (const x of [-0.15, 0.15]) kit.bar('wood', [x, 0, 0], [x, height, 0], 0.055);
    for (let y = 0.2; y < height - 0.1; y += 0.25) kit.bar('wood', [-0.17, y, 0], [0.17, y, 0], 0.04, { shade: 1.12 });
  });
}

/** @param {Kit} kit @param {number} size */
function palm(kit, size) {
  kit.group({ scale: size, sway: 0.02 }, () => {
    const bend = kit.random(0.16, 0.34);
    /** @type {Point} */
    let last = [0, 0, 0];
    for (let i = 1; i <= 5; i++) {
      const next = /** @type {Point} */ ([bend * (i / 5) ** 2 * 2, i * 0.44, 0]);
      kit.bar('trunk', last, next, 0.17 - i * 0.013, { sides: 6, shade: 0.95 + (i % 2) * 0.12 });
      last = next;
    }
    for (let i = 0; i < 8; i++) {
      kit.group({ at: last, turn: (i / 8) * Math.PI * 2, tilt: -0.38 }, () => {
        kit.slab(`leaf.${i % 2}`, [[-0.05, 0], [-0.17, 0.42], [0, 0.98], [0.17, 0.42], [0.05, 0]], 0.04);
        kit.group({ at: [0, 0, 0.72], tilt: 0.75 }, () => kit.slab(`leaf.${i % 2}`, [[-0.13, 0], [0, 0.62], [0.13, 0]], 0.035, [0, 0, 0], { shade: 0.9 }));
      });
    }
    for (const x of [-0.09, 0.09]) kit.ball('trunk', 0.09, [last[0] + x, last[1] - 0.12, 0.09], { detail: 0 });
  });
}

/** @param {Kit} kit @param {number} size */
function saguaro(kit, size) {
  kit.group({ scale: size }, () => {
    const limb = (/** @type {Point} */ from, /** @type {Point} */ to, /** @type {number} */ thick) => {
      kit.bar('leaf.1', from, to, thick, { sides: 7 });
      kit.ball('leaf.1', thick * 0.5, to, { shade: 1.08 });
    };
    limb([0, 0, 0], [0, 1.75, 0], 0.34);
    limb([0, 0.7, 0], [0.42, 0.78, 0], 0.2);
    limb([0.42, 0.74, 0], [0.42, 1.35, 0], 0.22);
    if (kit.chance(0.7)) {
      limb([0, 0.95, 0], [-0.38, 1.02, 0.05], 0.18);
      limb([-0.38, 1, 0.05], [-0.38, 1.45, 0.05], 0.2);
    }
    kit.ball('flower', 0.1, [0, 1.94, 0], { detail: 0 });
  });
}

/** A stack of worn rock. @param {Kit} kit @param {number} size @param {number} floors */
function stack(kit, size, floors) {
  for (let i = 0; i < floors; i++) {
    const wide = size * (1 - i * 0.13) * kit.random(0.86, 1.08);
    kit.post(['soil', 'rock', 'stone'][i % 3], [wide, 0.3, wide * 0.92], [kit.random(-0.06, 0.06), i * 0.29, kit.random(-0.06, 0.06)], { sides: 7, turn: i * 0.7 });
  }
}

/** @type {((kit: Kit, level: number, busy: boolean) => void)[]} */
const halls = [
  // A pueblo: blocks on top of blocks.
  (kit, level, busy) => {
    adobe(kit, [0, 0, -0.1], [2.9, 1.15, 2.4], { busy, door: true });
    if (level >= 2) adobe(kit, [-0.95, 0, 1.45], [1.15, 0.85, 0.95], { busy, shade: 0.96 });
    if (level >= 2) adobe(kit, [-0.2, 1.1, -0.35], [2.05, 1, 1.7], { busy, shade: 1.03 });
    if (level >= 3) ladder(kit, [0.85, 0, 1.5], 1.5);
    if (level >= 3) adobe(kit, [-0.45, 2.05, -0.5], [1.35, 0.95, 1.2], { busy });
    if (level >= 4) adobe(kit, [1.15, 1.1, -0.65], [0.95, 0.8, 1], { busy, shade: 0.97 });
    if (level >= 4) ladder(kit, [0.45, 1.1, 0.85], 1.35);
    if (level >= 5) cupola(kit, [-0.45, 2.98, -0.5], 0.56);
    if (level >= 5) cupola(kit, [1.15, 1.88, -0.65], 0.38, 'roof.2');
  },
  // A round hall under a large dome, with smaller ones beside it.
  (kit, level, busy) => {
    kit.post('wall', [1.42, 1.35, 1.34], [-0.2, 0, -0.3], { sides: 14 });
    kit.post('stone', [1.47, 0.16], [-0.2, 0, -0.3], { sides: 14, shade: 0.94 });
    kit.post('door', [1.37, 0.12], [-0.2, 1.05, -0.3], { sides: 14 });
    for (const angle of [-0.35, 0.3, 1.27, 1.9]) kit.window([0.28, 0.46], [Math.sin(angle) * 1.36 - 0.2, 0.42, Math.cos(angle) * 1.36 - 0.3], { turn: angle, lit: busy });
    kit.box('beam', [0.72, 0.95, 0.12], [0.76, 0, 0.66], { turn: Math.PI / 4 });
    kit.box('door', [0.54, 0.84, 0.16], [0.76, 0, 0.66], { turn: Math.PI / 4 });
    cupola(kit, [-0.2, 1.3, -0.3], 1.2);
    if (level >= 2) adobe(kit, [-0.75, 0, 1.4], [1.5, 0.95, 0.95], { busy });
    if (level >= 3) cupola(kit, [-0.75, 0.9, 1.4], 0.42, 'roof.0');
    if (level >= 3) adobe(kit, [1.45, 0, -0.75], [1, 1.35, 1.25], { busy, shade: 0.97 });
    if (level >= 4) cupola(kit, [1.45, 1.3, -0.75], 0.44, 'roof.2');
    if (level >= 4) kit.group({ at: [-1.35, 0, -1.15] }, () => {
      kit.post('wall', [0.4, 3.3, 0.3], [0, 0, 0], { sides: 9 });
      kit.post('door', [0.4, 0.12], [0, 2.75, 0], { sides: 9 });
    });
    if (level >= 5) cupola(kit, [-1.35, 3.2, -1.15], 0.38, 'roof.0');
    if (level >= 5) kit.post('beam', [0.52, 0.09], [-1.35, 3.2, -1.15], { sides: 9 });
  },
  // A tower that catches the wind, growing out of a courtyard.
  (kit, level, busy) => {
    const tall = [1.7, 2.5, 3.3, 4.1, 4.8][level - 1];
    adobe(kit, [0.3, 0, 0.5], [2.5, 0.95, 1.5], { busy, door: true });
    kit.group({ at: [-0.75, 0, -0.6] }, () => {
      kit.box('wall', [1.3, tall, 1.3], [0, 0, 0], { round: 0.08, shade: 1.02 });
      for (let y = 1.25; y < tall - 0.5; y += 0.8) {
        kit.window([0.26, 0.38], [0.15, y, 0.65], { lit: busy });
        kit.window([0.26, 0.38], [0.65, y, -0.15], { turn: TURN, lit: busy });
      }
      for (const turn of [0, TURN]) {
        kit.group({ turn }, () => {
          for (const x of [-0.4, 0, 0.4]) kit.box('beam', [0.22, 0.62, 0.05], [x, tall - 0.86, 0.64]);
          kit.bar('beam', [-0.95, tall - 1.02, 0.42], [0.95, tall - 1.02, 0.42], 0.08, { sides: 6 });
        });
      }
      kit.box('roof', [1.5, 0.14, 1.5], [0, tall - 0.02, 0]);
      kit.box('wall', [1.36, 0.16, 1.36], [0, tall + 0.1, 0], { round: 0.05 });
    });
    if (level >= 3) adobe(kit, [1.05, 0.9, 0.3], [0.95, 0.85, 1], { busy, shade: 0.97 });
    if (level >= 4) adobe(kit, [1.15, 0, -0.95], [1.4, 1.25, 1.2], { busy });
    if (level >= 5) cupola(kit, [1.15, 1.2, -0.95], 0.5);
    if (level >= 5) cupola(kit, [-0.75, 5.04, -0.6], 0.42);
  },
];
/** How high the walls reach at each level, for the scaffolding. */
const wallHeight = [1.2, 2, 2.6, 2.9, 3];

/** What grows on a small spot, and on a large one. */
const small = [
  (/** @type {Kit} */ kit) => saguaro(kit, kit.random(0.75, 1.15)),
  (/** @type {Kit} */ kit) => saguaro(kit, kit.random(0.6, 0.85)),
  (/** @type {Kit} */ kit) => palm(kit, kit.random(0.7, 0.95)),
  (/** @type {Kit} */ kit) => stack(kit, kit.random(0.4, 0.6), 2 + Math.floor(kit.random(0, 3))),
  // An agave.
  (/** @type {Kit} */ kit) => {
    for (let i = 0; i < 9; i++) kit.group({ turn: i * 2.4 }, () => kit.cone(`leaf.${i % 3}`, [0.1, 0.75 - i * 0.025], [0, 0, 0.05], { sides: 4, tilt: 1.15 - i * 0.11 }));
  },
  // Round cactuses in flower.
  (/** @type {Kit} */ kit) => {
    for (const [x, z, size] of [[0, 0, 0.32], [0.45, 0.2, 0.22], [-0.2, 0.42, 0.17]]) {
      kit.ball('leaf', [size, size * 0.9, size], [x, size * 0.7, z]);
      kit.ball('flower', size * 0.32, [x, size * 1.62, z], { detail: 0 });
    }
  },
];
const large = [
  // A pool with palms around it.
  (/** @type {Kit} */ kit) => {
    kit.post('meadow', [2, 0.05], [0, 0, 0], { sides: 13 });
    kit.post('stone', [1.5, 0.09], [0, 0, 0], { sides: 13, shade: 1.1 });
    kit.post('pool', [1.32, 0.05], [0, 0.06, 0], { sides: 13 });
    for (const [x, z, size] of [[-1.4, -0.7, 1.15], [1.1, -1.35, 0.9], [-1.25, 0.95, 0.8]]) kit.group({ at: [x, 0, z], turn: x * 3 }, () => palm(kit, size));
    for (let i = 0; i < 6; i++) kit.cone('leaf.2', [0.06, 0.4], [Math.cos(i * 0.4 + 0.2) * 1.45, 0.04, Math.sin(i * 0.4 + 0.2) * 1.45], { sides: 3 });
  },
  // An arch worn out of the rock.
  (/** @type {Kit} */ kit) => {
    for (const [side, floors] of [[-1.25, 6], [1.2, 5]]) kit.group({ at: [side, 0, 0] }, () => stack(kit, 0.72, floors));
    kit.box('soil', [3, 0.42, 0.95], [0, 1.66, 0], { round: 0.16, lean: -0.07 });
    kit.box('rock', [2.5, 0.26, 0.85], [0.05, 2.04, 0], { round: 0.1, lean: -0.07 });
    kit.group({ at: [0.1, 0, 0.95] }, () => saguaro(kit, 0.6));
  },
  // The ribs of something that lived here long ago.
  (/** @type {Kit} */ kit) => {
    kit.ball('meadow', [2.1, 0.32, 1.4], [0, -0.04, 0]);
    for (let i = 0; i < 6; i++) {
      const [x, size] = [i * 0.52 - 1.3, 1 - Math.abs(i - 2.2) * 0.13];
      for (const side of [1, -1]) {
        kit.bar('cloth.0', [x, 0.1, side * 0.62 * size], [x, 0.85 * size, side * 0.72 * size], 0.1);
        kit.bar('cloth.0', [x, 0.82 * size, side * 0.72 * size], [x, 1.25 * size, side * 0.2], 0.09);
      }
    }
    kit.bar('cloth.0', [-1.55, 1.05, 0], [1.6, 0.85, 0], 0.13, { sides: 6 });
    kit.ball('cloth.0', [0.42, 0.3, 0.3], [2, 0.36, 0.1], { detail: 1 });
    for (const side of [1, -1]) kit.cone('cloth.0', [0.08, 0.6], [1.9, 0.52, side * 0.2], { sides: 5, tilt: side * 0.9 });
  },
  // Camels that take their time.
  (/** @type {Kit} */ kit) => {
    kit.box('wood', [1.1, 0.26, 0.45], [-1.5, 0, 0.9], { turn: 0.5 });
    kit.box('crop', [0.96, 0.08, 0.32], [-1.5, 0.23, 0.9], { turn: 0.5 });
    for (const [x, z, size, turn] of [[0.2, -0.5, 1, 0.6], [0.4, 1, 0.8, 2.4]]) {
      kit.moving({ at: [x, 0, z], scale: size, turn }, (camel) => {
        camel.ball('camel', [0.36, 0.36, 0.62], [0, 0.98, 0]);
        camel.ball('camel', [0.24, 0.3, 0.26], [0, 1.32, -0.05], { detail: 1, shade: 1.06 });
        camel.box('roof.1', [0.7, 0.1, 0.42], [0, 1.2, 0.02], { shade: 1.05 });
        camel.bar('camel', [0, 1.05, 0.5], [0, 1.62, 0.92], 0.17, { sides: 6 });
        camel.ball('camel', [0.13, 0.14, 0.25], [0, 1.68, 1.04], { detail: 1, shade: 1.08 });
        for (const [lx, lz] of [[-0.18, 0.36], [0.18, 0.36], [-0.18, -0.36], [0.18, -0.36]]) camel.bar('camel', [lx, 0.8, lz], [lx, 0, lz], 0.1, { shade: 0.9 });
      }, (camel, t) => {
        camel.position.z = Math.sin(t * 0.13) * 0.5;
        camel.position.y = Math.abs(Math.sin(t * 1.6)) * 0.03;
        camel.rotation.y = Math.sin(t * 0.09) * 0.5;
      });
    }
    kit.group({ at: [1.6, 0, -1.1] }, () => palm(kit, 1));
  },
];

export const mesa = defineWorld({
  id: 'mesa',
  shape: 'round',
  around: 'land',
  air: { day: 'dust', night: 'sparks' },
  travel: { wagon: 'road', roamer: 'air' },
  light: { from: [-0.62, 0.66, 0.5], sun: 1.18, sky: 1.08 },
  day: {
    ground: '#ecc689', meadow: '#f5d7a0', soil: '#c2643f', rock: '#dd8f5f', stone: '#d8ab80', sand: '#f0c48a', path: '#f9e5c0',
    // The desert around the rock. Close by it is pale, far out it is red.
    shallow: '#f1c891', water: '#e8ae74', deep: '#d18a5a', foam: '#ffffff', pool: '#3fc1b8',
    leaf: ['#6fa157', '#4c8f6b', '#9fae58'], trunk: '#8f5f3f', crop: '#f0c75c', flower: ['#ff6f8f', '#ffffff', '#ffc94a'],
    wall: '#fae3bd', beam: '#74452e', wood: '#a9683c', door: '#238f8d', glass: '#54453f', camel: '#c98f56',
    roof: ['#2aa198', '#d6553a', '#eba336', '#5870b5'], accent: '#2aa198', cloth: ['#fff3dc', '#ffbf94', '#a6ddd3'],
    haze: '#fbdcb0', panel: '#3b1d1b', smoke: '#fff2df', sun: '#ffeccb', sky: '#fbe9d6',
  },
  night: {
    ground: '#54486a', meadow: '#5e5174', soil: '#4a2f4f', rock: '#5c4164', stone: '#6a5677', sand: '#5a4c70', path: '#75658a',
    shallow: '#4d4166', water: '#3f3459', deep: '#2a2447', pool: '#1f6f86',
    leaf: ['#33594f', '#28504f', '#4c5f4d'], wall: '#9a86a6', glass: '#2a2036', camel: '#75597a', cloth: ['#a99ab8', '#a27f95', '#7c9db0'],
    roof: ['#23707f', '#8a4256', '#93694f', '#44508c'], haze: '#231d3f', panel: '#1b1430', smoke: '#8a7fa6', sky: '#8f9aff',
  },
  parts: {
    ground(kit, { wild }) {
      kit.tile('sand', 0.34, -1.12, { grow: 0.55, round: 0.3 });
      ['soil', 'rock', 'soil', 'stone', 'soil'].forEach((color, i) => {
        kit.tile(color, 0.19, -0.98 + i * 0.17, { grow: [0.2, 0.1, 0.16, 0.03, 0.09][i], turn: i * 0.13, shade: i === 4 ? 0.88 : 1 });
      });
      kit.tile('ground', 0.18, -0.18, { grow: 0.14, round: 0.09 });
      for (let i = 0; i < 6; i++) {
        const [angle, far] = [kit.random(0, 6.28), kit.random(1, 3.9)];
        kit.post('meadow', [kit.random(0.5, 1.15), 0.02], [Math.cos(angle) * far, 0, Math.sin(angle) * far], { sides: 9, turn: angle });
      }
      for (let i = 0; i < 9; i++) {
        const [angle, far] = [kit.random(0, 6.28), kit.random(2.8, 4.6)];
        kit.ball('rock', kit.random(0.06, 0.14), [Math.cos(angle) * far, 0.02, Math.sin(angle) * far], { detail: 0 });
      }
      if (wild) return;
      kit.post('path', [2.6, 0.04], [-0.75, 0, -0.75], { sides: 14 });
      kit.post('path', [1.95, 0.045], [1.15, 0, 1.15], { sides: 14, shade: 1.02 });
      // A pattern of tiles in front of the door.
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        kit.box(i % 2 ? 'roof' : 'stone', [0.36, 0.055, 0.2], [1.25 + Math.cos(angle) * 1.15, 0, 1.25 + Math.sin(angle) * 1.15], { turn: -angle, shade: 1.05 });
      }
    },

    bridge(kit, { length }) {
      const planks = Math.round((length + 1.2) / 0.3);
      const sag = (/** @type {number} */ along) => 0.1 - Math.sin(along * Math.PI) * 0.36;
      for (let i = 0; i < planks; i++) {
        const along = (i + 0.5) / planks;
        kit.box('wood', [0.95, 0.07, 0.2], [0, sag(along), along * (length + 1.2) - 0.6], { shade: 0.9 + (i % 3) * 0.08 });
      }
      for (const side of [-0.5, 0.5]) {
        for (const end of [0, 1]) kit.box('beam', [0.13, 0.95, 0.13], [side, 0, end * (length + 1.2) - 0.6]);
        for (let i = 0; i < 6; i++) {
          const spot = (/** @type {number} */ k) => /** @type {Point} */ ([side, sag(k / 6) + 0.68, (k / 6) * (length + 1.2) - 0.6]);
          kit.bar('crop', spot(i), spot(i + 1), 0.045);
          if (i) kit.bar('crop', spot(i), [side, sag(i / 6), spot(i)[2]], 0.03);
        }
      }
    },

    wild(kit, { room }) {
      kit.pick(room > 1.6 ? large : small)(kit);
    },

    landmark(kit, { done }) {
      // A sundial. The hours around it light up in gold, one for every place that finished.
      kit.post('path', [2.75, 0.06], [0, 0, 0], { sides: 24 });
      kit.post('stone', [2.05, 0.12], [0, 0, 0], { sides: 24, shade: 1.08 });
      kit.post('pool', [1.55, 0.03], [0, 0.11, 0], { sides: 24 });
      kit.box('soil', [1.35, 0.3, 1.35], [0, 0.1, 0], { round: 0.05 });
      kit.box('wall', [1.05, 0.3, 1.05], [0, 0.38, 0], { round: 0.05 });
      for (const turn of [0, TURN]) {
        kit.group({ turn }, () => {
          kit.box('door', [0.5, 0.6, 0.05], [0, 1.15, 0.36]);
          kit.box('ember', [0.16, 0.16, 0.06], [0, 1.36, 0.37], { lit: true });
        });
      }
      kit.post('wall', [0.55, 4.5, 0.34], [0, 0.66, 0], { sides: 4 });
      for (const [y, wide] of [[1, 0.555], [3.9, 0.415]]) kit.post('door', [wide, 0.2, wide - 0.01], [0, y, 0], { sides: 4 });
      kit.cone('ember', [0.36, 0.62], [0, 5.16, 0], { sides: 4, glow: 0.3 });
      for (let hour = 0; hour < 12; hour++) {
        const angle = (hour / 12) * Math.PI * 2;
        const lit = hour < done;
        kit.box(lit ? 'ember' : 'rock', [0.42, 0.36, 0.24], [Math.cos(angle) * 2.38, 0.05, Math.sin(angle) * 2.38], { turn: TURN - angle, round: 0.05, glow: lit ? 0.35 : 0 });
      }
      kit.light('light', 6, [0, 1.4, 0], { strength: 1.1, day: 0 });
      kit.light('ember', 1.4, [0, 5.4, 0], { strength: 0.6, halo: 1.2, day: 0.05 });
    },

    keepsake(kit) {
      kit.box('stone', [0.82, 0.1, 0.82], [0, 0, 0], { round: 0.03 });
      kit.box('wall', [0.62, 0.48, 0.62], [0, 0.1, 0], { round: 0.04 });
      kit.dome('roof', [0.33, 0.3], [0, 0.58, 0], { sides: 9 });
      kit.ball('ember', 0.05, [0, 0.92, 0], { detail: 0 });
      kit.box('door', [0.2, 0.34, 0.05], [0, 0.1, 0.31], { lit: true });
      kit.light('light', 1.2, [0.2, 0.3, 0.5], { strength: 0.6, day: 0 });
    },

    hall(kit, { level, busy }) {
      kit.shade([5.2, 5], [0.2, 0.05, 0.2], 0.42);
      kit.pick(halls)(kit, level, busy);
      kit.group({ at: [2.2, 0, 0.9] }, () => palm(kit, 0.85));
      if (!busy) return;
      kit.light('light', 4.6, [0.6, 1, 2.6], { strength: 0.85, day: 0 });
      kit.light('light', 4.2, [2.7, 1, 0], { strength: 0.75, day: 0 });
    },

    works(kit, { level }) {
      const top = wallHeight[level - 1] + 1.5;
      // Two beams lean against each other and carry a rope with a basket of bricks.
      kit.group({ at: [1.9, 0, -1.5], turn: -0.5 }, () => {
        for (const [x, z] of [[-0.75, -0.5], [0.75, -0.5], [0, 0.9]]) kit.bar('wood', [x, 0, z], [0, top, 0], 0.14, { sides: 6 });
        kit.bar('beam', [-0.48, top * 0.36, -0.32], [0.48, top * 0.36, -0.32], 0.1);
        kit.bar('wood', [0, top - 0.2, -1.2], [0, top + 0.35, 2.6], 0.13, { sides: 6 });
        kit.box('stone', [0.6, 0.5, 0.5], [0, top - 0.62, -1.15], { shade: 0.85 });
        kit.moving({ at: [0, top + 0.3, 2.45] }, (rope) => {
          rope.bar('crop', [0, 0, 0], [0, -1, 0], 0.035);
        }, (rope, t) => {
          rope.scale.y = top * 0.5 + Math.sin(t * 0.36) * top * 0.3;
        });
        kit.moving({ at: [0, top + 0.3, 2.45] }, (basket) => {
          basket.post('wood', [0.24, 0.3, 0.34], [0, -0.34, 0], { sides: 8 });
          for (const x of [-0.1, 0.1]) basket.box('soil', [0.18, 0.12, 0.3], [x, -0.1, 0], { shade: 1.2 });
        }, (basket, t) => {
          basket.position.y = -(top * 0.5 + Math.sin(t * 0.36) * top * 0.3);
          basket.rotation.y = Math.sin(t * 0.6) * 0.4;
        });
      });
      for (const [x, z, turn] of [[-1.3, 1.55, 0], [0.4, 1.75, 0.1], [1.75, -0.2, TURN]]) ladder(kit, [x, 0, z + 0.25], wallHeight[level - 1] + 0.3, turn);
      for (let i = 0; i < 14; i++) kit.box('soil', [0.4, 0.16, 0.2], [1.9 + (i % 3) * 0.44, Math.floor(i / 6) * 0.17, 2 + (Math.floor(i / 3) % 2) * 0.26], { shade: 1.05 + (i % 4) * 0.08 });
    },

    tower(kit) {
      // An observatory. Its telescope looks at everything twice.
      kit.shade([2.7, 2.7], [0, 0.05, 0], 0.4);
      kit.box('soil', [1.6, 0.34, 1.6], [0, 0, 0], { round: 0.1 });
      kit.post('wall', [0.92, 2.9, 0.72], [0, 0.3, 0], { sides: 4 });
      for (const y of [1.3, 2.45]) kit.post('reviewing', [0.96 - y * 0.06, 0.26, 0.94 - y * 0.06], [0, y, 0], { sides: 4, glow: 0.35 });
      kit.box('beam', [1.5, 0.12, 1.5], [0, 3.16, 0]);
      kit.box('wall', [1.36, 0.24, 1.36], [0, 3.26, 0], { round: 0.05 });
      kit.box('door', [0.4, 0.72, 0.08], [0.02, 0.32, 0.64]);
      kit.window([0.22, 0.34], [0, 1.8, 0.56]);
      kit.window([0.22, 0.34], [0.56, 1.8, 0], { turn: TURN });
      kit.light('reviewing', 2.4, [0, 3.9, 0], { strength: 0.6, halo: 1.3, day: 0.25 });
      kit.moving({ at: [0, 3.5, 0] }, (dome) => {
        dome.dome('reviewing', [0.62, 0.6], [0, 0, 0], { sides: 12, detail: 4 });
        dome.box('panel', [0.2, 0.52, 0.5], [0, 0.12, 0.3]);
        dome.bar('metal', [0, 0.3, 0.1], [0, 0.56, 1.05], 0.26, { sides: 9 });
        dome.bar('ember', [0, 0.53, 0.94], [0, 0.58, 1.1], 0.32, { sides: 9 });
        dome.ray('reviewing', [11, 3.4], [0, 0.56, 1], { tilt: 0.42, strength: 1.5, day: 0.55 });
      }, (dome, t) => {
        dome.rotation.y = t * 0.4;
      });
    },

    signal(kit) {
      // A fire on a pillar of rock, so it shows over every roof.
      kit.pulse('waiting', 3.4, [0, 0.1, 0]);
      ['soil', 'rock', 'soil', 'stone', 'soil'].forEach((color, i) => {
        kit.post(color, [0.82 - i * 0.11, 0.36, 0.76 - i * 0.1], [0, i * 0.34, 0], { sides: 7, turn: i * 0.5 });
      });
      kit.post('metal', [0.34, 0.34, 0.62], [0, 1.7, 0], { sides: 9, shade: 0.55 });
      kit.fire([0, 1.92, 0], 1.6);
      kit.light('light', 9, [0, 2.3, 0], { strength: 1.1, day: 0.25, flicker: 0.12 });
      kit.smoke('waiting', [0, 3, 0], { size: 0.56, height: 6.2, count: 10, speed: 0.08, glow: 0.4 });
    },

    bunting(kit) {
      const poles = /** @type {Point[]} */ ([[-2.1, 0, 2.6], [0.4, 0, 3.1], [2.9, 0, 2.5], [3, 0, 0.1]]);
      poles.forEach(([x, , z], i) => {
        kit.bar('beam', [x, 0, z], [x, 2.3, z], 0.1, { sides: 6 });
        // A golden sun on every pole.
        kit.group({ at: [x, 2.55, z], turn: Math.PI / 4 }, () => {
          kit.post('ready', [0.24, 0.07], [0, 0, 0], { sides: 12, tilt: TURN, glow: 0.8 });
          for (let ray = 0; ray < 8; ray++) kit.group({ lean: (ray / 8) * Math.PI * 2 }, () => kit.cone('ready', [0.07, 0.2], [0, 0.26, 0.03], { sides: 4, glow: 0.6 }));
        });
        kit.light('ready', 2.3, [x, 2.4, z], { strength: 0.75, halo: 0.9, day: 0.05 });
        const next = poles[i + 1];
        if (!next) return;
        for (let k = 1; k <= 5; k++) {
          const share = k / 6;
          const spot = /** @type {Point} */ ([x + (next[0] - x) * share, 2.1 - Math.sin(share * Math.PI) * 0.4, z + (next[2] - z) * share]);
          kit.group({ at: spot, sway: 0.12 }, () => {
            kit.ball(`crew.${(i * 5 + k) % 6}`, [0.12, 0.16, 0.12], [0, -0.16, 0], { detail: 1, glow: 0.45 });
            kit.post('ember', [0.05, 0.05], [0, 0, 0], { sides: 5 });
          });
        }
        for (let k = 0; k < 6; k++) {
          const spot = (/** @type {number} */ share) => /** @type {Point} */ ([x + (next[0] - x) * share, 2.12 - Math.sin(share * Math.PI) * 0.4, z + (next[2] - z) * share]);
          kit.bar('beam', spot(k / 6), spot((k + 1) / 6), 0.03);
        }
      });
      kit.light('ready', 4.4, [0.4, 1, 3.1], { strength: 0.6, day: 0.05 });
    },

    flag(kit) {
      // A tall banner that hangs from a crossbeam.
      kit.post('soil', [0.55, 0.26, 0.46], [2.1, 0, 2.1], { sides: 8 });
      kit.bar('wood', [2.1, 0.2, 2.1], [2.1, 4.5, 2.1], 0.12, { sides: 6 });
      kit.ball('ember', 0.16, [2.1, 4.6, 2.1], { detail: 0, glow: 0.5 });
      kit.flag('done', [0.95, 2.5], [2.1, 1.85, 2.1], { turn: Math.PI / 4 });
      kit.flag('done', [0.95, 0.24], [2.1, 1.6, 2.1], { turn: Math.PI / 4, shade: 0.75 });
      kit.light('done', 3, [2.1, 2, 2.1], { strength: 0.4, day: 0 });
      for (let i = 0; i < 5; i++) kit.spun(`roof.${i % 4}`, [[0.1, 0], [0.19, 0.16], [0.1, 0.3], [0.13, 0.36]], [2.1 + Math.cos(i * 1.1) * 0.75, 0, 2.1 + Math.sin(i * 1.1) * 0.75], { sides: 8 });
    },

    ruin(kit, { level }) {
      const tall = 0.55 + level * 0.2;
      kit.shade([4.8, 4.4], [0.1, 0.05, 0.1], 0.45);
      // The sand is taking it back.
      kit.ball('meadow', [2.1, 0.5, 1.5], [-0.5, -0.1, -0.3]);
      kit.ball('ground', [1.5, 0.36, 1.2], [0.9, -0.06, 0.7], { shade: 1.04 });
      for (const [x, z, w, d, h, lean] of [
        [-1.3, -1, 0.75, 0.3, 1.6, 0.05], [-0.45, -1.05, 0.85, 0.3, 1.1, 0], [0.75, -1, 0.9, 0.3, 0.8, -0.08],
        [-1.45, 0, 0.3, 1.1, 1, 0.08], [1.35, -0.3, 0.3, 0.8, 1.05, -0.1], [0.4, 1.05, 0.95, 0.3, 0.55, 0.12],
      ]) kit.box('wall', [w, h * tall, d], [x, 0, z], { round: 0.08, shade: 0.86, lean });
      kit.bar('beam', [-1.3, 0.2, 0.8], [0.2, 1.2 * tall, -0.9], 0.12, { sides: 6 });
      kit.bar('beam', [0.6, 0.15, 1], [1.2, 1 * tall, -0.7], 0.11, { sides: 6 });
      for (let i = 0; i < 12; i++) {
        const size = kit.random(0.14, 0.34);
        kit.box(i % 3 ? 'wall' : 'roof', [size, size * 0.7, size], [kit.random(-1.4, 1.8), kit.random(0.08, 0.26), kit.random(-0.7, 1.7)], { turn: i, tilt: 0.4, shade: 0.85 });
      }
      kit.smoke('smoke', [-0.2, 0.4, -0.2], { size: 0.3, height: 2.6, count: 4, speed: 0.08 });
      for (const [x, z] of [[2.1, 1.3], [1.5, 2.1], [0.5, 2.5]]) {
        kit.bar('wood', [x, 0, z], [x, 0.75, z], 0.07);
        kit.box('failed', [0.2, 0.2, 0.05], [x, 0.62, z], { turn: Math.PI / 4, glow: 0.3 });
      }
      kit.bar('failed', [2.1, 0.45, 1.3], [1.5, 0.45, 2.1], 0.05);
      kit.bar('failed', [1.5, 0.45, 2.1], [0.5, 0.45, 2.5], 0.05);
    },

    home(kit, { index, awake }) {
      kit.shade([1.7, 1.7], [0, 0.05, 0], 0.32);
      if (index % 3 === 1) {
        // A clay hut.
        kit.dome('wall', [0.6, 0.86], [0, 0, 0], { sides: 11, detail: 4 });
        kit.post('crew', [0.585, 0.13, 0.55], [0, 0.32, 0], { sides: 11 });
        kit.box('beam', [0.3, 0.44, 0.1], [0, 0, 0.54], { lit: awake ? 'light' : false });
        kit.post('crew', [0.14, 0.12, 0.09], [0, 0.82, 0], { sides: 8 });
      } else {
        // A cloth on four poles, with a rug under it.
        kit.box('crew', [1, 0.035, 0.85], [0, 0, 0.05], { shade: 0.78 });
        for (const [x, z] of [[-0.52, 0.46], [0.52, 0.46], [-0.52, -0.44], [0.52, -0.44]]) kit.bar('wood', [x, 0, z], [x, 0.78, z], 0.05);
        kit.hip('crew', [1.24, 0.34, 1.12], [0, 0.76, 0], { ridge: 0.45 });
        kit.box('crew', [1.16, 0.1, 1.04], [0, 0.68, 0], { shade: 0.9 });
        kit.box('cloth.0', [1, 0.6, 0.04], [0, 0.1, -0.42]);
        kit.ball('cloth.1', [0.2, 0.09, 0.12], [-0.22, 0.12, 0]);
        kit.spun('roof.1', [[0.07, 0], [0.13, 0.1], [0.07, 0.2], [0.09, 0.24]], [0.3, 0.03, 0.1], { sides: 7 });
      }
      kit.bar('beam', [0.68, 0, 0.5], [0.68, 0.6, 0.5], 0.05);
      kit.ball('light', 0.09, [0.68, 0.66, 0.5], { detail: 0, lit: awake });
      if (awake) kit.light('light', 1.7, [0.3, 0.5, 0.6], { strength: 0.9, halo: 0.42, day: 0 });
    },

    worker(kit, { role, index }) {
      // A robe and something on the head against the sun.
      const clothes = role === 'clearer' ? 'vest' : role === 'reviewer' ? 'cloth.0' : 'crew';
      kit.post(clothes, [0.22, 0.56, 0.11], [0, 0, 0], { sides: 8 });
      kit.post(role === 'crew' ? 'cloth.0' : 'ember', [0.175, 0.06, 0.165], [0, 0.25, 0], { sides: 8 });
      kit.ball('skin', 0.15, [0, 0.68, 0], { detail: 1 });
      for (const side of [-1, 1]) kit.bar(clothes, [side * 0.12, 0.5, 0], [side * 0.22, 0.28, 0.12], 0.09, { shade: 0.9 });
      const wrap = role === 'clearer' ? 'helmet' : role === 'reviewer' ? 'reviewing' : index === 1 ? 'hat' : 'cloth.0';
      if (role === 'crew' && index === 1) {
        kit.cone(wrap, [0.32, 0.2], [0, 0.76, 0], { sides: 9 });
      } else {
        kit.dome(wrap, [0.175, 0.17], [0, 0.7, -0.01], { sides: 8 });
        kit.box(wrap, [0.26, 0.24, 0.06], [0, 0.5, -0.14], { shade: 0.92 });
      }
      if (role === 'clearer') kit.bar('wood', [0.26, 0.05, 0.12], [0.26, 0.95, 0.05], 0.045).box('metal', [0.3, 0.08, 0.06], [0.26, 0.9, 0.05]);
      else if (role === 'reviewer') kit.bar('metal', [0.2, 0.5, 0.12], [0.1, 0.72, 0.36], 0.07, { sides: 6 });
      else if (index === 0) kit.spun('roof.1', [[0.08, 0], [0.14, 0.1], [0.07, 0.22], [0.09, 0.26]], [0, 0.86, 0], { sides: 7 });
      else if (index === 2) kit.box('soil', [0.26, 0.18, 0.18], [0, 0.3, 0.22], { shade: 1.2 });
    },

    wagon(kit, { cargo }) {
      kit.group({ at: [0, SAND, 0] }, () => {
        for (const x of [-0.55, 0.55]) {
          for (const z of [-0.95, 0.75]) {
            kit.post('beam', [0.32, 0.12], [x + 0.06, 0.32, z], { sides: 12, lean: TURN });
            kit.post('ember', [0.1, 0.16], [x + 0.08, 0.32, z], { sides: 6, lean: TURN });
          }
        }
        kit.box('vest', [0.98, 0.16, 2.4], [0, 0.4, -0.1]);
        for (const x of [-0.46, 0.46]) kit.box('wood', [0.07, 0.3, 1.5], [x, 0.54, 0.32]);
        // A cloth against the sun for whoever steers.
        for (const [x, z] of [[-0.4, -0.55], [0.4, -0.55], [-0.4, -1.2], [0.4, -1.2]]) kit.bar('wood', [x, 0.5, z], [x, 1.35, z], 0.05);
        kit.hip('vest', [1.05, 0.26, 0.95], [0, 1.32, -0.88], { ridge: 0.5 });
        kit.box('wood', [0.8, 0.3, 0.24], [0, 0.54, -1.1]);
        kit.ball('waiting', 0.1, [0, 1.62, -0.88], { detail: 0, glow: 1, blink: 0.8 });
        kit.light('waiting', 2.2, [0, 0.9, 0], { strength: 0.6, halo: 0.6, day: 0.2 });
        if (cargo === 'rubble') {
          for (let i = 0; i < 11; i++) {
            const size = kit.random(0.2, 0.36);
            kit.box(['wall', 'soil', 'beam', 'roof'][i % 4], [size, size * 0.7, size], [kit.random(-0.3, 0.3), 0.56 + (i > 6 ? 0.18 : 0), kit.random(-0.3, 0.9)], { turn: i, tilt: 0.3 });
          }
        } else if (cargo === 'keepsake') kit.group({ at: [0, 0.56, 0.35] }, () => kit.part('keepsake'));
        else for (const [x, z] of [[-0.2, 0.1], [0.18, 0.55]]) kit.spun('roof.1', [[0.12, 0], [0.22, 0.2], [0.1, 0.42], [0.14, 0.5]], [x, 0.56, z], { sides: 8 });
      });
    },

    roamer(kit, { index }) {
      // A balloon in broad stripes.
      const outline = /** @type {[number, number][]} */ ([[0.28, 0], [0.86, 0.72], [1.22, 1.45], [1.3, 2.05], [1.08, 2.7], [0.62, 3.12], [0.001, 3.28]]);
      for (let i = 0; i < outline.length - 1; i++) {
        kit.spun(i % 2 ? `roof.${index % 4}` : 'cloth.0', [outline[i], outline[i + 1]], [0, 1.4, 0], { sides: 14 });
      }
      kit.box('wood', [0.52, 0.42, 0.52], [0, 0, 0], { round: 0.04 });
      kit.box('beam', [0.6, 0.08, 0.6], [0, 0.4, 0]);
      for (const [x, z] of [[-0.24, 0.24], [0.24, 0.24], [-0.24, -0.24], [0.24, -0.24]]) kit.bar('beam', [x, 0.44, z], [x * 1.1, 1.46, z * 1.1], 0.03);
      kit.ball('skin', 0.12, [0.05, 0.62, 0.05]);
      kit.cone('hat', [0.17, 0.14], [0.05, 0.7, 0.05]);
      kit.cone('flame', [0.09, 0.34], [0, 1.12, 0], { sides: 5, glow: 1 });
      kit.light('flame', 3, [0, 1.3, 0], { strength: 0.6, halo: 1.3, day: 0.05, flicker: 0.15 });
    },
  },
});
