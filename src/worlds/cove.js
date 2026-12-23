import { defineWorld } from '../world.js';

/**
 * Cove: a harbour town on small islands. This is the default world, so any part another world
 * leaves out looks like this one.
 *
 * Only the sides that face the front (+x and +z) get doors and windows. Nobody sees the others.
 */

/** @typedef {import('../kit.js').Kit} Kit */
/** @typedef {import('../kit.js').Point} Point */

const TURN = Math.PI / 2;
const FLOOR = 1.08;

/** A window in its frame, with flowers under some of them. @param {Kit} kit @param {Point} at @param {number} turn @param {boolean} busy */
function framedWindow(kit, [x, y, z], turn, busy) {
  kit.group({ at: [x, y, z], turn }, () => {
    kit.box('beam', [0.46, 0.56, 0.05]);
    kit.window([0.34, 0.44], [0, 0.06, 0.02], { lit: busy });
    kit.box('beam', [0.03, 0.44, 0.03], [0, 0.06, 0.06]);
    if (kit.chance(0.45)) {
      kit.box('wood', [0.5, 0.1, 0.14], [0, -0.08, 0.09]);
      for (const side of [-0.15, 0, 0.15]) kit.ball('flower', 0.075, [side, 0.05, 0.1], { detail: 0 });
    }
  });
}

/**
 * A timber-framed house.
 * @param {Kit} kit
 * @param {{ at?: Point, size: [number, number], floors: number, ridge?: 'x' | 'z', roof?: number, door?: 'x' | 'z', busy: boolean, base?: string }} plan
 */
function house(kit, { at = [0, 0, 0], size: [w, d], floors, ridge = 'x', roof = 1.15, door, busy, base = 'stone' }) {
  kit.group({ at }, () => {
    kit.box(base, [w + 0.14, 0.24, d + 0.14]);
    for (let floor = 0; floor < floors; floor++) {
      const [fw, fd] = [w + floor * 0.12, d + floor * 0.12];
      const y = 0.22 + floor * FLOOR;
      kit.box('wall', [fw, FLOOR, fd], [0, y, 0]);
      kit.box('beam', [fw + 0.1, 0.12, fd + 0.1], [0, y + FLOOR - 0.1, 0]);
      for (const [x, z] of [[-1, 1], [1, 1], [1, -1]]) {
        kit.box('beam', [0.13, FLOOR, 0.13], [x * (fw / 2 - 0.03), y, z * (fd / 2 - 0.03)]);
      }
      for (const side of /** @type {const} */ (['z', 'x'])) {
        const wide = side === 'z' ? fw : fd;
        const deep = (side === 'z' ? fd : fw) / 2;
        const count = Math.max(1, Math.round(wide / 0.95));
        for (let i = 0; i < count; i++) {
          const along = (i - (count - 1) / 2) * (wide / count);
          const spot = /** @type {Point} */ (side === 'z' ? [along, y, deep] : [deep, y, -along]);
          const turn = side === 'z' ? 0 : TURN;
          if (door === side && floor === 0 && i === Math.floor(count / 2)) {
            kit.group({ at: spot, turn }, () => {
              kit.box('beam', [0.62, 0.9, 0.06]);
              kit.box('door', [0.46, 0.8, 0.1]);
              kit.box('stone', [0.76, 0.12, 0.34], [0, -0.22, 0.2]);
              kit.ball('light', 0.07, [0.42, 0.78, 0.12], { detail: 0, lit: busy });
            });
          } else {
            framedWindow(kit, [spot[0], spot[1] + 0.3, spot[2]], turn, busy);
          }
        }
      }
    }
    const grown = (floors - 1) * 0.12;
    pitched(kit, [0, 0.2 + floors * FLOOR, 0], ridge === 'x' ? [w + grown, d + grown] : [d + grown, w + grown], roof, ridge);
  });
}

/** A pitched roof laid in courses, with its gable end in the front. @param {Kit} kit @param {Point} at @param {[number, number]} size along the ridge, and across it @param {number} height @param {'x' | 'z'} ridge */
function pitched(kit, at, [long, wide], height, ridge) {
  kit.group({ at, turn: ridge === 'x' ? 0 : TURN }, () => {
    kit.gable('wall', [long, height, wide]);
    const half = wide / 2 + 0.24;
    const steep = Math.atan2(height, wide / 2);
    const slope = half / Math.cos(steep);
    const courses = 3;
    for (const side of [1, -1]) {
      for (let i = 0; i < courses; i++) {
        const middle = ((i + 0.5) / courses) * slope;
        kit.box('roof', [long + 0.42, 0.11, slope / courses + 0.07], [
          0, height - Math.sin(steep) * middle + 0.03, side * Math.cos(steep) * middle,
        ], { tilt: side * (steep - 0.06), shade: 1.05 - i * 0.045 });
      }
    }
    kit.box('roof', [long + 0.5, 0.13, 0.2], [0, height + 0.04, 0], { shade: 0.86 });
  });
}

/** @param {Kit} kit @param {Point} at @param {number} height @param {boolean} busy */
function chimney(kit, [x, y, z], height, busy) {
  kit.box('stone', [0.34, height, 0.34], [x, y, z], { shade: 0.92 });
  kit.box('stone', [0.42, 0.1, 0.42], [x, y + height, z], { shade: 0.8 });
  if (busy) kit.smoke('smoke', [x, y + height + 0.1, z], { size: 0.3, height: 2.6, count: 5, speed: 0.12 });
}

/** A round tower with a pointed roof. @param {Kit} kit @param {Point} at @param {number} radius @param {number} height @param {boolean} busy @param {number} [spire] */
function turret(kit, [x, y, z], radius, height, busy, spire = 1.7) {
  kit.group({ at: [x, y, z] }, () => {
    kit.post('stone', [radius * 1.1, 0.3, radius], [0, 0, 0], { sides: 10, shade: 0.9 });
    kit.post('wall', [radius, height - 0.3], [0, 0.3, 0], { sides: 10 });
    kit.post('beam', [radius * 1.06, 0.12], [0, height - 0.95, 0], { sides: 10 });
    kit.post('beam', [radius * 1.18, 0.14], [0, height - 0.06, 0], { sides: 10 });
    for (const angle of [0.1, 0.78, 1.46]) {
      const [sx, sz] = [Math.sin(angle) * radius * 0.96, Math.cos(angle) * radius * 0.96];
      kit.window([0.26, 0.44], [sx, height - 0.68, sz], { turn: angle, lit: busy });
      if (height > 2.4) kit.window([0.22, 0.38], [sx, height - 1.75, sz], { turn: angle, lit: busy });
    }
    kit.cone('roof', [radius * 1.42, spire], [0, height + 0.06, 0], { sides: 10 });
    kit.ball('ember', 0.09, [0, height + spire + 0.08, 0], { detail: 0 });
  });
}

/**
 * Three kinds of hall. Each gets a list of what every level adds, so a new level only ever adds to
 * the one before it, apart from the roofs that have to make room.
 * @type {((kit: Kit, level: number, busy: boolean) => void)[]}
 */
const halls = [
  // A townhouse with a wing and, in the end, a turret.
  (kit, level, busy) => {
    if (level >= 5) turret(kit, [-1.35, 0, -1.05], 0.72, 4.7, busy, 2);
    house(kit, { at: [0, 0, -0.2], size: [2.5, 2.1], floors: level >= 4 ? 3 : level >= 2 ? 2 : 1, door: level >= 3 ? 'x' : 'z', busy });
    chimney(kit, [0.75, (level >= 4 ? 3 : level >= 2 ? 2 : 1) * FLOOR + 0.6, -0.75], 1, busy);
    if (level >= 3) house(kit, { at: [-0.45, 0, 1.25], size: [1.5, 1.5], floors: level >= 4 ? 2 : 1, ridge: 'z', roof: 0.95, door: 'z', busy });
  },
  // A long hall that gets a porch, then a bell tower.
  (kit, level, busy) => {
    const floors = level >= 3 ? 2 : 1;
    house(kit, { at: [0.1, 0, -0.1], size: [3, 1.9], floors, roof: 1.35, door: level >= 2 ? undefined : 'z', busy });
    chimney(kit, [1, floors * FLOOR + 0.7, -0.6], 1.05, busy);
    if (level >= 2) house(kit, { at: [0.35, 0, 1.15], size: [1.3, 0.9], floors, ridge: 'z', roof: 0.8, door: 'z', busy });
    if (level >= 4) {
      const tall = level >= 5 ? 4 : 3;
      house(kit, { at: [-1.5, 0, 0.45], size: [1.15, 1.15], floors: tall, roof: 0.01, busy });
      kit.hip('roof', [1.95, level >= 5 ? 2.3 : 1.1, 1.95], [-1.5, 0.3 + tall * FLOOR, 0.45]);
      if (level >= 5) {
        kit.post('beam', [0.4, 0.06], [-1.5, 0.5 + 3.35 * FLOOR, 1.32], { sides: 12, tilt: TURN });
        kit.post('wall', [0.34, 0.08], [-1.5, 0.5 + 3.35 * FLOOR, 1.32], { sides: 12, tilt: TURN, lit: busy });
        kit.ball('ember', 0.1, [-1.5, 2.7 + 4 * FLOOR, 0.45], { detail: 0 });
      }
    }
  },
  // A round keep with houses leaning against it.
  (kit, level, busy) => {
    const tall = [1.7, 1.7, 2.8, 2.8, 3.9][level - 1];
    kit.post('stone', [1.32, tall, 1.2], [-0.35, 0, -0.45], { sides: 12 });
    kit.post('beam', [1.34, 0.14], [-0.35, tall, -0.45], { sides: 12 });
    kit.post('wall', [1.34, 0.85], [-0.35, tall + 0.14, -0.45], { sides: 12 });
    kit.cone('roof', [1.75, 1.75], [-0.35, tall + 0.95, -0.45], { sides: 12 });
    kit.ball('ember', 0.1, [-0.35, tall + 2.76, -0.45], { detail: 0 });
    for (const angle of [-0.2, 0.42, 1.05, 1.68]) {
      const [sx, sz] = [Math.sin(angle), Math.cos(angle)];
      kit.window([0.3, 0.42], [sx * 1.29 - 0.35, tall + 0.36, sz * 1.29 - 0.45], { turn: angle, lit: busy });
      if (level >= 3) kit.window([0.2, 0.42], [sx * 1.22 - 0.35, tall - 1, sz * 1.22 - 0.45], { turn: angle, lit: busy });
    }
    if (level < 2) kit.box('door', [0.52, 0.9, 0.12], [-0.05, 0.05, 0.8], { turn: 0.24 });
    if (level >= 2) house(kit, { at: [0.35, 0, 0.95], size: [2, 1.35], floors: level >= 4 ? 2 : 1, roof: 0.9, door: 'z', busy });
    if (level >= 2) chimney(kit, [1.05, (level >= 4 ? 2 : 1) * FLOOR + 0.5, 0.6], 0.8, busy);
    if (level >= 5) turret(kit, [1.35, 0, -0.55], 0.6, 3.3, busy, 1.5);
  },
];

/** How high the walls reach at each level, for the scaffolding. */
const wallHeight = [1.4, 2.4, 2.5, 3.5, 3.6];

/** @param {Kit} kit @param {number} size */
function leafy(kit, size) {
  kit.group({ at: [0, 0, 0], scale: size, sway: 0.022 }, () => {
    kit.post('trunk', [0.15, 0.95, 0.09], [0, 0, 0], { sides: 5 });
    kit.ball('leaf', [0.72, 0.66, 0.72], [0, 1.4, 0]);
    kit.ball('leaf', 0.46, [0.42, 1.12, 0.26], { detail: 0, shade: 0.93 });
    kit.ball('leaf', 0.42, [-0.4, 1.2, 0.3], { detail: 0, shade: 1.08 });
    kit.ball('leaf', 0.36, [-0.1, 1.9, 0.05], { detail: 0, shade: 1.12 });
  });
}

/** @param {Kit} kit @param {number} size */
function pine(kit, size) {
  kit.group({ at: [0, 0, 0], scale: size, sway: 0.018 }, () => {
    kit.post('trunk', [0.12, 0.6, 0.1], [0, 0, 0], { sides: 5 });
    [[0.74, 1.05, 0.4], [0.58, 0.95, 0.95], [0.4, 0.9, 1.5]].forEach(([radius, height, y], i) => {
      kit.cone('leaf.1', [radius, height], [0, y, 0], { sides: 7, turn: i, shade: 0.92 + i * 0.09 });
    });
  });
}

/** @param {Kit} kit @param {number} spread @param {number} count */
function flowers(kit, spread, count) {
  for (let i = 0; i < count; i++) {
    const [angle, far] = [kit.random(0, 6.28), Math.sqrt(kit.random()) * spread];
    const at = /** @type {Point} */ ([Math.cos(angle) * far, 0, Math.sin(angle) * far]);
    kit.cone('leaf.2', [0.05, kit.random(0.18, 0.32)], at, { sides: 3 });
    if (kit.chance(0.5)) kit.ball(`flower.${i % 3}`, 0.06, [at[0], 0.28, at[2]], { detail: 0 });
  }
}

/** What grows on empty land, for a small spot and for a large one. */
const small = [
  (/** @type {Kit} */ kit) => leafy(kit, kit.random(0.8, 1.15)),
  (/** @type {Kit} */ kit) => leafy(kit, kit.random(0.75, 1)),
  (/** @type {Kit} */ kit) => pine(kit, kit.random(0.85, 1.25)),
  (/** @type {Kit} */ kit) => {
    kit.ball('leaf.2', [0.42, 0.34, 0.4], [0, 0.22, 0], { detail: 0 });
    kit.ball('leaf', [0.3, 0.26, 0.3], [0.34, 0.16, 0.14], { detail: 0 });
    flowers(kit, 0.7, 5);
  },
  (/** @type {Kit} */ kit) => {
    kit.ball('rock', [0.42, 0.34, 0.36], [0, 0.12, 0], { detail: 0, turn: kit.random(0, 3) });
    kit.ball('rock', [0.24, 0.2, 0.22], [0.4, 0.06, 0.2], { detail: 0, turn: 1, shade: 1.1 });
    flowers(kit, 0.75, 4);
  },
];
const large = [
  // A pond with lilies and reeds.
  (/** @type {Kit} */ kit) => {
    kit.post('sand', [1.75, 0.05], [0, 0, 0], { sides: 11 });
    kit.post('water', [1.5, 0.05], [0, 0.02, 0], { sides: 11, turn: 0.3 });
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.4;
      kit.post('leaf.2', [0.19, 0.03], [Math.cos(angle) * 0.9, 0.07, Math.sin(angle) * 0.8], { sides: 7 });
      if (i % 2) kit.ball('flower.1', 0.08, [Math.cos(angle) * 0.9, 0.14, Math.sin(angle) * 0.8], { detail: 0 });
    }
    kit.group({ at: [-1.2, 0, 0.8], sway: 0.05 }, () => {
      for (let i = 0; i < 7; i++) {
        const at = /** @type {Point} */ ([kit.random(-0.4, 0.4), 0, kit.random(-0.4, 0.4)]);
        const tall = kit.random(0.7, 1.15);
        kit.post('leaf', [0.025, tall], at, { sides: 3 });
        kit.post('trunk', [0.05, 0.22], [at[0], tall - 0.12, at[2]], { sides: 4 });
      }
    });
    kit.group({ at: [1.3, 0, -0.9] }, () => leafy(kit, 0.95));
  },
  // A grove on a rise.
  (/** @type {Kit} */ kit) => {
    kit.ball('meadow', [1.9, 0.5, 1.7], [0, -0.05, 0]);
    for (const [x, z, y, size] of [[-0.6, -0.5, 0.33, 1.25], [0.6, -0.3, 0.32, 1], [0, 0.65, 0.3, 0.85], [1.3, 0.5, 0.05, 0.9]]) {
      kit.group({ at: [x, y, z] }, () => pine(kit, size));
    }
  },
  // A field of wheat with a scarecrow.
  (/** @type {Kit} */ kit) => {
    kit.box('soil', [3.2, 0.06, 2.6], [0, 0, 0], { shade: 1.12 });
    for (let row = 0; row < 6; row++) {
      kit.group({ at: [0, 0.05, row * 0.42 - 1.05], sway: 0.05 }, () => {
        kit.box('crop', [2.9, 0.42, 0.2], [0, 0, 0], { shade: 0.95 + (row % 2) * 0.09 });
        kit.box('crop', [2.8, 0.14, 0.12], [0, 0.42, 0], { shade: 1.12 });
      });
    }
    kit.bar('wood', [0.4, 0, 0], [0.4, 1.35, 0], 0.07);
    kit.bar('wood', [0, 1.05, 0], [0.8, 1.05, 0], 0.06);
    kit.post('cloth', [0.24, 0.45, 0.14], [0.4, 0.68, 0], { sides: 5 });
    kit.ball('crop', 0.15, [0.4, 1.36, 0], { detail: 0 });
    kit.cone('hat', [0.24, 0.24], [0.4, 1.45, 0]);
  },
  // Sheep behind a fence.
  (/** @type {Kit} */ kit) => {
    for (const [a, b] of [[[-1.6, 1.3], [1.6, 1.3]], [[1.6, 1.3], [1.6, -1.3]], [[-1.6, 1.3], [-1.6, -1.3]]]) {
      for (const y of [0.28, 0.5]) kit.bar('wood', [a[0], y, a[1]], [b[0], y, b[1]], 0.05);
      for (let i = 0; i <= 3; i++) kit.box('wood', [0.09, 0.66, 0.09], [a[0] + ((b[0] - a[0]) * i) / 3, 0, a[1] + ((b[1] - a[1]) * i) / 3]);
    }
    for (let i = 0; i < 3; i++) {
      const [x, z, pace] = [kit.random(-0.9, 0.9), kit.random(-0.7, 0.7), kit.random(0.12, 0.2)];
      kit.moving({ at: [x, 0, z], turn: kit.random(0, 6) }, (sheep) => {
        sheep.ball('wall', [0.26, 0.21, 0.34], [0, 0.34, 0], { detail: 1 });
        sheep.ball('beam', [0.11, 0.12, 0.13], [0, 0.42, 0.36], { detail: 0 });
        for (const [lx, lz] of [[-0.12, 0.15], [0.12, 0.15], [-0.12, -0.15], [0.12, -0.15]]) sheep.box('beam', [0.06, 0.2, 0.06], [lx, 0, lz]);
      }, (sheep, t) => {
        const step = Math.sin(t * pace);
        sheep.position.z = step * 0.45;
        sheep.position.y = Math.abs(Math.sin(t * 6)) * 0.03 * Math.abs(Math.cos(t * pace));
        sheep.rotation.y = Math.sin(t * pace * 0.7) * 0.7;
      });
    }
    kit.group({ at: [-1.2, 0, -1.2] }, () => leafy(kit, 1.1));
  },
];

export const cove = defineWorld({
  id: 'cove',
  around: 'water',
  air: { day: 'petals', night: 'fireflies' },
  day: {
    ground: '#93c765', meadow: '#a6d574', soil: '#8a6a4f', rock: '#9b9fa3', sand: '#f0dcae', path: '#d9cda2',
    leaf: ['#5da84d', '#3f8f5a', '#86bf4e', '#e59a4a'], trunk: '#7a5a42', crop: '#efc85c',
    flower: ['#ffffff', '#ff8fa8', '#ffd94f'],
    water: '#45b7c9', shallow: '#93e3d3', deep: '#2b8fb5', foam: '#ffffff',
    wall: '#fbf1dc', beam: '#7c5238', wood: '#b98652', stone: '#b7b3aa', door: '#3f7f8f', glass: '#5f8ea0',
    roof: ['#e2694a', '#4d87ad', '#e5a63f', '#7f77b8', '#5f9d7a'], cloth: ['#fff3da', '#ffd9c2', '#d9ecf0'],
    haze: '#9fdbe6', panel: '#12313d',
  },
  night: {
    ground: '#2f6157', meadow: '#376c5e', soil: '#3b3a4c', rock: '#4c5a78', sand: '#5f6f86', path: '#52657a',
    leaf: ['#275648', '#1f4c4c', '#33644c', '#6a5a52'], trunk: '#363348', crop: '#6d7458',
    flower: ['#a9bbdf', '#8d6f9c', '#a39a78'],
    water: '#16486a', shallow: '#256f86', deep: '#0e2c4d', foam: '#7fa9d6',
    wall: '#8b93b4', beam: '#3a3450', wood: '#5a4f62', stone: '#5d6786', door: '#2c4f6b',
    roof: ['#8d4650', '#345a86', '#8a6a4c', '#54508c', '#3b6a6c'], cloth: ['#8f97b5', '#8b7f97', '#7a93ad'],
    haze: '#0d2440', panel: '#0b1a2b',
  },
  parts: {
    ground(kit, { wild }) {
      kit.tile('sand', 0.5, -1.2, { grow: 0.36, round: 0.3 });
      kit.tile('soil', 0.95, -1.1, { grow: 0.02 });
      kit.tile('soil', 0.24, -0.52, { grow: 0.07, shade: 0.88 });
      kit.tile('ground', 0.3, -0.3, { grow: 0.12, round: 0.14 });
      for (let i = 0; i < 7; i++) {
        const [angle, far] = [kit.random(0, 6.28), kit.random(1, 4)];
        const size = kit.random(0.5, 1.25);
        kit.post('meadow', [size, 0.02], [Math.cos(angle) * far, 0, Math.sin(angle) * far], { sides: 7, turn: angle });
      }
      for (let i = 0; i < 16; i++) {
        const [angle, far] = [kit.random(0, 6.28), kit.random(2.6, 4.5)];
        kit.cone('leaf.2', [0.05, kit.random(0.16, 0.34)], [Math.cos(angle) * far, 0, Math.sin(angle) * far], { sides: 3, turn: angle });
      }
      if (!wild) {
        kit.post('path', [2.75, 0.04], [-0.7, 0, -0.7], { sides: 10 });
        kit.post('path', [2.1, 0.045], [1.15, 0, 1.15], { sides: 9, shade: 1.02 });
        for (let i = 0; i < 12; i++) {
          const [angle, far] = [kit.random(0, 6.28), kit.random(0.4, 1.8)];
          kit.post('stone', [kit.random(0.12, 0.24), 0.07], [1.2 + Math.cos(angle) * far, 0, 1.2 + Math.sin(angle) * far], { sides: 6, shade: 1.08 });
        }
      }
    },

    bridge(kit, { length }) {
      const planks = Math.round((length + 1.4) / 0.24);
      for (let i = 0; i < planks; i++) {
        const along = (i + 0.5) / planks;
        const rise = Math.sin(along * Math.PI) * 0.34;
        kit.box('wood', [1.05, 0.09, 0.2], [0, rise + 0.02, along * (length + 1.4) - 0.7], { shade: 0.92 + (i % 3) * 0.06 });
      }
      for (const side of [-0.52, 0.52]) {
        let last = /** @type {Point} */ ([side, 0.55, -0.7]);
        for (let i = 0; i <= 4; i++) {
          const along = i / 4;
          const [y, z] = [Math.sin(along * Math.PI) * 0.34, along * (length + 1.4) - 0.7];
          kit.box('beam', [0.1, 0.62, 0.1], [side, y, z]);
          const top = /** @type {Point} */ ([side, y + 0.55, z]);
          if (i) kit.bar('wood', last, top, 0.06);
          last = top;
        }
      }
    },

    wild(kit, { room }) {
      kit.pick(room > 1.6 ? large : small)(kit);
    },

    landmark(kit) {
      kit.post('path', [2.5, 0.05], [0, 0, 0], { sides: 14 });
      kit.post('stone', [1.65, 0.28, 1.5], [0, 0, 0], { sides: 12 });
      kit.post('stone', [1.3, 0.24, 1.2], [0, 0.28, 0], { sides: 12, shade: 1.08 });
      kit.post('wall', [1.05, 3.3, 0.68], [0, 0.5, 0], { sides: 8 });
      kit.post('beam', [0.94, 0.12], [0, 1.65, 0], { sides: 8 });
      kit.post('beam', [0.98, 0.14, 0.94], [0, 3.72, 0], { sides: 8 });
      kit.post('roof.0', [0.86, 1.15, 0.12], [0, 3.86, 0], { sides: 8 });
      kit.ball('ember', 0.12, [0, 5.05, 0], { detail: 0 });
      kit.box('door', [0.56, 0.95, 0.14], [0.68, 0.5, 0.68], { turn: Math.PI / 4 });
      for (const [turn, y] of [[0, 2.1], [TURN, 2.1], [0, 1.1], [TURN, 1.1], [Math.PI / 4, 2.9]]) {
        const far = 0.96 - y * 0.115;
        kit.window([0.32, 0.46], [Math.sin(turn) * far, y + 0.4, Math.cos(turn) * far], { turn });
      }
      kit.moving({ at: [0.62, 3.45, 0.62], turn: Math.PI / 4 }, (sails) => {
        sails.post('beam', [0.16, 0.34], [0, 0, 0], { tilt: TURN, sides: 8 });
        for (let i = 0; i < 4; i++) {
          sails.group({ lean: i * TURN, at: [0, 0, 0.3] }, () => {
            sails.box('beam', [0.09, 2.5, 0.08], [0, 0, 0]);
            for (let k = 0; k < 6; k++) sails.box('wood', [0.62, 0.05, 0.05], [0.24, 0.52 + k * 0.38, 0]);
            sails.box('cloth.0', [0.5, 1.95, 0.03], [0.3, 0.5, -0.03]);
          });
        }
      }, (sails, t) => {
        sails.rotation.z = t * 0.35;
      });
      kit.light('light', 5.5, [1.6, 1.4, 1.6], { strength: 1.1, day: 0 });
      for (const [x, z] of [[2.05, 0.4], [0.4, 2.05]]) {
        kit.bar('beam', [x, 0, z], [x, 1.25, z], 0.08);
        kit.ball('light', 0.14, [x, 1.34, z], { detail: 0, lit: true });
        kit.light('light', 2.4, [x, 1.3, z], { strength: 0.9, halo: 0.7, day: 0 });
      }
    },

    keepsake(kit) {
      kit.box('stone', [0.92, 0.1, 0.8]);
      kit.box('wall', [0.74, 0.52, 0.6], [0, 0.1, 0]);
      kit.box('beam', [0.78, 0.07, 0.64], [0, 0.56, 0]);
      kit.gable('roof', [0.98, 0.48, 0.86], [0, 0.62, 0]);
      kit.box('door', [0.18, 0.34, 0.05], [-0.14, 0.1, 0.3]);
      kit.window([0.16, 0.18], [0.16, 0.26, 0.29]);
      kit.window([0.16, 0.18], [0.36, 0.26, 0], { turn: TURN });
      kit.light('light', 1.3, [0.4, 0.3, 0.4], { strength: 0.6, day: 0 });
    },

    site(kit) {
      const [w, d] = [1.45, 1.25];
      const stakes = /** @type {Point[]} */ ([[-w, 0, d], [w, 0, d], [w, 0, -d], [-w, 0, -d]]);
      stakes.forEach(([x, , z], i) => {
        kit.box('wood', [0.1, 0.72, 0.1], [x, 0, z]);
        kit.box('planning', [0.13, 0.12, 0.13], [x, 0.66, z], { glow: 0.5 });
        const [nx, , nz] = stakes[(i + 1) % 4];
        kit.bar('ember', [x, 0.5, z], [nx, 0.5, nz], 0.035);
      });
      kit.box('soil', [2.5, 0.06, 2.1], [0, 0.02, 0]);
      // A table with the plans on it.
      kit.group({ at: [1.9, 0, 1.9], turn: 0.5 }, () => {
        kit.box('wood', [1.1, 0.08, 0.72], [0, 0.6, 0], { tilt: 0.12 });
        for (const [x, z] of [[-0.45, 0.26], [0.45, 0.26], [-0.45, -0.26], [0.45, -0.26]]) kit.box('beam', [0.08, 0.6, 0.08], [x, 0, z]);
        kit.box('planning', [0.82, 0.02, 0.5], [0, 0.69, 0], { tilt: 0.12, glow: 0.35 });
        kit.box('cloth.0', [0.5, 0.025, 0.05], [0, 0.71, 0.05], { tilt: 0.12 });
      });
      for (let i = 0; i < 5; i++) kit.box('wood', [1.3, 0.11, 0.2], [-1.9 + (i % 2) * 0.08, Math.floor(i / 2) * 0.12, 1.7 + (i % 2) * 0.24], { shade: 0.94 + i * 0.03 });
    },

    hall(kit, { level, busy }) {
      kit.shade([5.4, 5], [0.2, 0.05, 0.2], 0.42);
      kit.pick(halls)(kit, level, busy);
      if (busy) {
        kit.light('light', 4.6, [0.6, 1, 2.6], { strength: 0.85, day: 0 });
        kit.light('light', 4.2, [2.7, 1, 0], { strength: 0.75, day: 0 });
      }
    },

    works(kit, { level }) {
      const top = wallHeight[level - 1] + 0.5;
      for (const x of [-1.45, -0.15, 1.15]) {
        for (const z of [2.15, 2.6]) kit.bar('wood', [x, 0, z], [x, top, z], 0.07, { shade: 0.95 });
      }
      for (let y = 0.95; y < top; y += 1.05) {
        kit.box('wood', [2.9, 0.06, 0.58], [-0.15, y, 2.38], { shade: 1.08 });
        kit.bar('wood', [-1.45, y + 0.45, 2.6], [1.15, y + 0.45, 2.6], 0.045);
        kit.bar('beam', [-1.45, y - 0.9, 2.62], [-0.15, y, 2.62], 0.045);
      }
      kit.group({ at: [2.3, 0, -1.75] }, () => {
        const tall = top + 2.1;
        kit.box('stone', [0.95, 0.24, 0.95]);
        for (const [x, z] of [[-0.2, 0.2], [0.2, 0.2], [0.2, -0.2]]) kit.bar('helmet', [x, 0.2, z], [x, tall, z], 0.075);
        for (let y = 0.25; y < tall - 0.3; y += 0.46) {
          kit.bar('helmet', [-0.2, y, 0.2], [0.2, y + 0.46, 0.2], 0.045, { shade: 0.92 });
          kit.bar('helmet', [0.2, y, 0.2], [0.2, y + 0.46, -0.2], 0.045, { shade: 0.92 });
        }
        kit.moving({ at: [0, tall, 0] }, (arm) => {
          arm.box('helmet', [0.56, 0.5, 0.6], [0, 0, 0], { shade: 0.94 });
          arm.box('glass', [0.42, 0.26, 0.05], [0, 0.16, 0.3]);
          for (const y of [0.55, 0.86]) arm.bar('helmet', [0, y, -1.3], [0, y - (y > 0.6 ? 0.2 : 0), 3.7], 0.075);
          for (let z = -1.2; z < 3.5; z += 0.6) arm.bar('helmet', [0, 0.56, z], [0, 0.84 - (z + 1.3) * 0.03, z + 0.3], 0.045, { shade: 0.9 });
          arm.box('stone', [0.5, 0.6, 0.5], [0, 0.1, -1.25], { shade: 0.75 });
          arm.bar('helmet', [0, 0.5, 0], [0, 1.5, 0], 0.08);
          arm.bar('metal', [0, 1.45, 0], [0, 0.7, 3.2], 0.025);
          arm.bar('metal', [0, 1.45, 0], [0, 0.8, -1.2], 0.025);
          arm.moving({ at: [0, 0.5, 2.7] }, (load) => {
            load.bar('metal', [0, 0, 0], [0, -1, 0], 0.03);
          }, (load, t) => {
            load.scale.y = 1.45 + Math.sin(t * 0.32) * 0.75;
          });
          arm.moving({ at: [0, 0.5, 2.7] }, (load) => {
            load.box('metal', [0.14, 0.14, 0.14], [0, -0.1, 0]);
            for (const z of [-0.16, 0, 0.16]) load.box('wood', [1.15, 0.1, 0.13], [0, -0.32, z]);
          }, (load, t) => {
            load.position.y = -1.45 - Math.sin(t * 0.32) * 0.75;
            load.rotation.y = Math.sin(t * 0.5) * 0.25;
          });
        }, (arm, t) => {
          arm.rotation.y = -0.75 + Math.sin(t * 0.21) * 0.8;
        });
      });
      for (let i = 0; i < 6; i++) kit.box('wood', [0.22, 0.1, 1.15], [2.2 + (i % 3) * 0.25, Math.floor(i / 3) * 0.11, 1.75], { shade: 0.92 + (i % 3) * 0.06 });
    },

    tower(kit) {
      kit.shade([2.6, 2.6], [0, 0.05, 0], 0.4);
      kit.post('rock', [0.98, 0.36, 0.85], [0, 0, 0], { sides: 9 });
      ['wall', 'reviewing', 'wall', 'reviewing'].forEach((color, i) => {
        const at = (/** @type {number} */ level) => 0.7 - level * 0.075;
        kit.post(color, [at(i), 0.86, at(i + 1)], [0, 0.36 + i * 0.86, 0], { sides: 10, shade: i % 2 ? 0.86 : 1 });
      });
      kit.post('beam', [0.66, 0.12], [0, 3.8, 0], { sides: 10 });
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        kit.bar('beam', [Math.cos(angle) * 0.58, 3.9, Math.sin(angle) * 0.58], [Math.cos(angle) * 0.58, 4.16, Math.sin(angle) * 0.58], 0.04);
      }
      kit.ring('beam', [0.58, 0.07], [0, 4.18, 0], { sides: 10 });
      kit.post('reviewing', [0.26, 0.5], [0, 3.95, 0], { sides: 8, glow: 1 });
      kit.cone('roof.1', [0.5, 0.55], [0, 4.5, 0], { sides: 10 });
      kit.ball('ember', 0.07, [0, 5.1, 0], { detail: 0 });
      kit.box('door', [0.36, 0.66, 0.1], [0.45, 0.36, 0.45], { turn: Math.PI / 4 });
      kit.light('reviewing', 2.6, [0, 3.9, 0], { strength: 0.7, halo: 1.5, day: 0.3 });
      kit.moving({ at: [0, 4.2, 0] }, (beam) => {
        beam.ray('reviewing', [11, 3.4], [0, 0, 0], { tilt: 0.42, strength: 1.5, day: 0.55 });
      }, (beam, t) => {
        beam.rotation.y = t * 0.42;
      });
    },

    signal(kit) {
      kit.pulse('waiting', 3.4, [0, 0.12, 0]);
      kit.post('rock', [0.78, 0.4, 0.62], [0, 0, 0], { sides: 8 });
      kit.post('stone', [0.58, 0.34, 0.66], [0, 0.4, 0], { sides: 8 });
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        kit.bar('metal', [Math.cos(angle) * 0.5, 0.65, Math.sin(angle) * 0.5], [Math.cos(angle) * 0.68, 1.2, Math.sin(angle) * 0.68], 0.06, { shade: 0.6 });
        kit.bar('trunk', [Math.cos(angle) * 0.42, 0.74, Math.sin(angle) * 0.42], [Math.cos(angle + 2.5) * 0.2, 1.3, Math.sin(angle + 2.5) * 0.2], 0.13);
      }
      kit.ring('metal', [0.68, 0.1], [0, 1.2, 0], { sides: 12, shade: 0.6 });
      kit.fire([0, 0.85, 0], 1.55);
      kit.light('light', 9, [0, 1.5, 0], { strength: 1.1, day: 0.25, flicker: 0.12 });
      kit.smoke('waiting', [0, 2, 0], { size: 0.56, height: 6.8, count: 11, speed: 0.08, glow: 0.4 });
    },

    bunting(kit) {
      const poles = /** @type {Point[]} */ ([[-2.1, 0, 2.6], [0.4, 0, 3.1], [2.9, 0, 2.5], [3, 0, 0.1]]);
      poles.forEach(([x, , z], i) => {
        kit.bar('wood', [x, 0, z], [x, 2.05, z], 0.09);
        kit.ball('ready', 0.15, [x, 2.16, z], { detail: 0, glow: 0.8 });
        kit.light('ready', 2.3, [x, 2, z], { strength: 0.75, halo: 0.75, day: 0.05 });
        const next = poles[i + 1];
        if (!next) return;
        let last = /** @type {Point} */ ([x, 1.95, z]);
        for (let k = 1; k <= 6; k++) {
          const share = k / 6;
          const spot = /** @type {Point} */ ([x + (next[0] - x) * share, 1.95 - Math.sin(share * Math.PI) * 0.36, z + (next[2] - z) * share]);
          kit.bar('ember', last, spot, 0.03);
          const turn = Math.atan2(-(next[2] - z), next[0] - x);
          if (k < 6) kit.group({ at: spot, turn, sway: 0.1 }, () => kit.cone(`crew.${(i * 5 + k) % 6}`, [0.15, 0.36], [0, 0, 0], { sides: 4, tilt: Math.PI, glow: 0.25 }));
          last = spot;
        }
      });
      kit.group({ at: [0.4, 0, 3.1] }, () => kit.light('ready', 4.4, [0, 1, 0], { strength: 0.6, day: 0.05 }));
    },

    flag(kit) {
      kit.post('stone', [0.5, 0.24, 0.42], [2.1, 0, 2.1], { sides: 8 });
      kit.bar('wood', [2.1, 0.2, 2.1], [2.1, 4.4, 2.1], 0.11);
      kit.ball('ember', 0.15, [2.1, 4.5, 2.1], { detail: 0, glow: 0.5 });
      kit.flag('done', [1.7, 1.05], [2.1, 3.25, 2.1], { turn: Math.PI / 4 });
      kit.light('done', 3, [2.1, 2, 2.1], { strength: 0.4, day: 0 });
      for (let i = 0; i < 9; i++) kit.ball(`flower.${i % 3}`, 0.1, [2.1 + Math.cos(i * 0.7) * 0.62, 0.1, 2.1 + Math.sin(i * 0.7) * 0.62], { detail: 0 });
    },

    ruin(kit, { level }) {
      const tall = 0.5 + level * 0.24;
      kit.shade([4.6, 4.2], [0.1, 0.05, 0.1], 0.5);
      kit.box('stone', [2.9, 0.16, 2.4], [0, 0, 0], { shade: 0.86 });
      for (const [x, z, w, d, h] of [
        [-1.2, -1.05, 0.5, 0.16, 1.5], [-0.65, -1.05, 0.62, 0.16, 1.05], [0.1, -1.05, 0.8, 0.16, 0.55], [1.1, -1.05, 0.55, 0.16, 0.9],
        [-1.38, -0.5, 0.16, 0.8, 1.15], [-1.38, 0.35, 0.16, 0.7, 0.6], [-1.38, 1.05, 0.16, 0.34, 0.85], [1.38, -0.75, 0.16, 0.5, 0.7],
      ]) kit.box('wall', [w, h * tall, d], [x, 0.14, z], { shade: 0.82 });
      kit.box('beam', [0.15, 1.7 * tall, 0.15], [-1.38, 0.1, -1.05]);
      kit.bar('beam', [-1.2, 0.1, 0.9], [0.3, 1.1 * tall, -0.7], 0.14);
      kit.bar('beam', [0.9, 0.1, 0.8], [0.1, 0.85 * tall, -0.9], 0.13);
      for (let i = 0; i < 15; i++) {
        const [x, z] = [kit.random(-1.3, 1.6), kit.random(-0.8, 1.6)];
        const size = kit.random(0.14, 0.36);
        kit.box(i % 3 ? 'stone' : 'roof', [size, size * 0.6, size * 0.8], [x, kit.random(0.04, 0.2), z], { turn: kit.random(0, 3), tilt: kit.random(-0.4, 0.4), shade: 0.86 });
      }
      kit.smoke('smoke', [-0.2, 0.4, -0.2], { size: 0.3, height: 2.6, count: 4, speed: 0.08 });
      for (const [x, z, turn] of [[2.2, 1.5, 0.6], [0.6, 2.45, -0.1]]) {
        kit.group({ at: [x, 0, z], turn }, () => {
          for (const side of [-0.45, 0.45]) kit.box('wood', [0.08, 0.72, 0.08], [side, 0, 0]);
          for (let i = 0; i < 5; i++) kit.box(i % 2 ? 'wall' : 'failed', [0.24, 0.2, 0.06], [i * 0.24 - 0.48, 0.44, 0.05]);
        });
      }
    },

    home(kit, { index, awake }) {
      kit.shade([1.7, 1.7], [0, 0.05, 0], 0.32);
      if (index % 3 === 1) {
        // A round tent with a pointed top.
        kit.post('cloth', [0.52, 0.5, 0.5], [0, 0, 0], { sides: 9 });
        kit.post('crew', [0.55, 0.1], [0, 0.44, 0], { sides: 9 });
        kit.cone('crew', [0.66, 0.6], [0, 0.52, 0], { sides: 9 });
        kit.box('beam', [0.27, 0.4, 0.06], [0, 0, 0.48], { lit: awake ? 'light' : false });
        kit.ball('ember', 0.06, [0, 1.13, 0], { detail: 0 });
      } else {
        // A ridge tent, open at the front.
        kit.gable('crew', [1.15, 0.86, 1.05], [0, 0.02, 0], { turn: TURN });
        kit.gable('beam', [0.03, 0.62, 0.7], [0, 0.02, 0.575], { turn: TURN, lit: awake ? 'light' : false });
        kit.bar('wood', [0, 0.86, -0.6], [0, 0.86, 0.68], 0.05);
        kit.box('sand', [0.5, 0.05, 0.3], [0, 0, 0.74], { shade: 0.9 });
      }
      kit.bar('beam', [0.62, 0, 0.42], [0.62, 0.62, 0.42], 0.05);
      kit.ball('light', 0.085, [0.62, 0.66, 0.42], { detail: 0, lit: awake });
      if (awake) kit.light('light', 1.7, [0.4, 0.5, 0.7], { strength: 0.9, halo: 0.42, day: 0 });
    },

    worker(kit, { role, index }) {
      const clothes = role === 'clearer' ? 'vest' : role === 'reviewer' ? 'wall' : 'crew';
      for (const side of [-0.08, 0.08]) kit.box('beam', [0.1, 0.16, 0.12], [side, 0, 0]);
      kit.post(clothes, [0.21, 0.44, 0.13], [0, 0.13, 0], { sides: 7 });
      if (role === 'clearer') kit.post('ember', [0.19, 0.06], [0, 0.29, 0], { sides: 7 });
      kit.ball('skin', 0.155, [0, 0.68, 0], { detail: 1 });
      for (const side of [-1, 1]) kit.bar(clothes, [side * 0.15, 0.5, 0], [side * 0.21, 0.3, 0.1], 0.08, { shade: 0.9 });
      if (role === 'clearer' || (role === 'crew' && index === 0)) {
        kit.dome('helmet', [0.18, 0.16], [0, 0.71, 0], { sides: 8 });
        kit.post('helmet', [0.21, 0.03], [0, 0.71, 0.03], { sides: 8 });
      } else if (role === 'reviewer') {
        kit.dome('reviewing', [0.18, 0.15], [0, 0.72, 0], { sides: 8 });
        kit.bar('metal', [0.22, 0.32, 0.12], [0.24, 0.52, 0.2], 0.035);
        kit.ring('metal', [0.1, 0.05], [0.25, 0.61, 0.24], { tilt: TURN, sides: 9 });
      } else if (index === 1) {
        kit.post('hat', [0.28, 0.035], [0, 0.76, 0], { sides: 9 });
        kit.dome('hat', [0.15, 0.15], [0, 0.78, 0], { sides: 8 });
      } else {
        kit.dome('trunk', [0.165, 0.15], [0, 0.71, -0.02], { sides: 7 });
      }
      if (role === 'clearer') kit.bar('wood', [0.24, 0.05, 0.12], [0.24, 0.95, 0.05], 0.045).box('metal', [0.3, 0.08, 0.06], [0.24, 0.9, 0.05]);
      else if (role === 'crew' && index === 0) kit.bar('wood', [0.2, 0.6, -0.5], [0.2, 0.62, 0.5], 0.09);
      else if (role === 'crew' && index === 2) kit.box('wood', [0.26, 0.22, 0.2], [0, 0.3, 0.22]);
    },

    wagon(kit, { cargo }) {
      // A work barge.
      kit.slab('vest', [[-0.62, -1.5], [-0.62, 1.05], [0, 1.75], [0.62, 1.05], [0.62, -1.5]], 0.42, [0, -0.86, 0]);
      kit.slab('wall', [[-0.68, -1.56], [-0.68, 1.08], [0, 1.84], [0.68, 1.08], [0.68, -1.56]], 0.1, [0, -0.46, 0]);
      kit.box('wood', [1.1, 0.05, 2.5], [0, -0.38, -0.2]);
      kit.box('wall', [0.78, 0.62, 0.7], [0, -0.35, -1.05]);
      kit.box('glass', [0.62, 0.24, 0.74], [0, -0.08, -1.05], { lit: true });
      kit.box('vest', [0.92, 0.09, 0.86], [0, 0.27, -1.05]);
      kit.ball('waiting', 0.1, [0, 0.42, -1.05], { detail: 0, glow: 1, blink: 0.8 });
      kit.light('waiting', 2.2, [0, 0.2, 0], { strength: 0.6, halo: 0.6, day: 0.2 });
      if (cargo === 'rubble') {
        for (let i = 0; i < 11; i++) {
          const size = kit.random(0.2, 0.4);
          kit.box(['stone', 'wall', 'beam', 'roof'][i % 4], [size, size * 0.6, size], [kit.random(-0.36, 0.36), -0.34 + (i > 6 ? 0.18 : 0), kit.random(-0.4, 0.75)], { turn: i, tilt: 0.3 });
        }
      } else if (cargo === 'keepsake') {
        kit.group({ at: [0, -0.33, 0.25], scale: 0.95 }, () => kit.part('keepsake'));
      } else {
        for (const [x, z] of [[-0.28, 0.1], [0.22, 0.35]]) kit.cone('vest', [0.14, 0.32], [x, -0.33, z], { sides: 7 });
        kit.box('metal', [0.36, 0.2, 0.3], [0.2, -0.33, -0.3]);
      }
    },

    roamer(kit, { index }) {
      // A small sailing boat. Its sails catch the wind from the side, so they show from everywhere.
      kit.slab('wood', [[-0.4, -1.15], [-0.56, 0.2], [0, 1.45], [0.56, 0.2], [0.4, -1.15]], 0.36, [0, -0.86, 0]);
      kit.slab('wall', [[-0.46, -1.2], [-0.62, 0.22], [0, 1.55], [0.62, 0.22], [0.46, -1.2]], 0.09, [0, -0.53, 0]);
      kit.box('wood', [0.8, 0.05, 0.2], [0, -0.42, -0.65], { shade: 1.1 });
      kit.bar('beam', [0, -0.5, 0.2], [0, 2.55, 0.2], 0.09);
      const sail = (/** @type {string} */ color, /** @type {number} */ foot, /** @type {number} */ height, /** @type {number} */ turn) => {
        kit.group({ at: [0, -0.05, 0.2], turn }, () => {
          kit.slab(color, [[0.05, 0], [foot, 0.12], [0.05, height]], 0.05, [0, 0, 0], { tilt: -TURN });
          kit.bar('beam', [0, 0, 0], [foot, 0.1, 0], 0.05);
        });
      };
      sail('cloth.0', 1.35, 2.5, TURN + 0.62);
      sail(`roof.${index % 5}`, 1.05, 1.95, 0.42 - TURN);
      kit.ball('light', 0.1, [0, 2.6, 0.2], { detail: 0, lit: true });
      kit.light('light', 2, [0, 0.4, 0], { strength: 0.7, halo: 0.5, day: 0 });
    },
  },
});
