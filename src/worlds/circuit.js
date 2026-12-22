import { defineWorld } from '../world.js';

/** Circuit: a city of chips on a board, where robots print the buildings. White by day, neon by night. */

/** @typedef {import('../kit.js').Kit} Kit */
/** @typedef {import('../kit.js').Point} Point */

const TURN = Math.PI / 2;
/** The board lies this far below the plots. */
const BOARD = -0.85;

/** A chip with legs on the two sides that show. @param {Kit} kit @param {Point} at @param {Point} size @param {string} [color] */
function chip(kit, at, [w, h, d], color = 'chip') {
  kit.group({ at }, () => {
    kit.box(color, [w, h, d], [0, 0, 0], { round: 0.05 });
    for (const [side, wide, deep] of /** @type {[number, number, number][]} */ ([[0, w, d / 2], [TURN, d, w / 2]])) {
      const legs = Math.max(2, Math.round(wide / 0.32));
      kit.group({ turn: side }, () => {
        for (let i = 0; i < legs; i++) kit.box('metal', [0.12, h * 0.55, 0.14], [(i - (legs - 1) / 2) * (wide / legs), 0, deep + 0.05]);
      });
    }
  });
}

/** A tower of servers. Its lights blink while someone works. @param {Kit} kit @param {Point} at @param {[number, number]} size @param {number} floors @param {boolean} busy */
function rack(kit, at, [w, d], floors, busy) {
  kit.group({ at }, () => {
    kit.box('metal', [w + 0.14, 0.14, d + 0.14], [0, 0, 0], { shade: 0.8 });
    for (let i = 0; i < floors; i++) {
      const y = 0.14 + i * 0.5;
      kit.box('wall', [w, 0.44, d], [0, y, 0], { round: 0.04 });
      kit.box('chip', [w - 0.1, 0.07, d - 0.1], [0, y + 0.43, 0]);
      for (const [turn, wide, deep] of [[0, w, d / 2], [TURN, d, w / 2]]) {
        kit.group({ at: [0, y, 0], turn }, () => {
          kit.box('glass', [wide - 0.3, 0.2, 0.03], [-0.06, 0.12, deep], { lit: busy ? 'trace' : false });
          for (let k = 0; k < 2; k++) {
            kit.box(busy ? ['working', 'reviewing', 'ready'][Math.floor(kit.random(0, 3))] : 'chip', [0.07, 0.07, 0.04], [wide / 2 - 0.12, 0.11 + k * 0.13, deep], busy ? { glow: 1, blink: kit.random(0.3, 1.3) } : {});
          }
        });
      }
    }
    kit.box('roof', [w + 0.06, 0.1, d + 0.06], [0, 0.14 + floors * 0.5, 0], { round: 0.03 });
  });
}

/** Cooling ribs with a fan on top. @param {Kit} kit @param {Point} at @param {number} size @param {number} height @param {boolean} busy */
function cooler(kit, at, size, height, busy) {
  kit.group({ at }, () => {
    for (let i = 0; i < 7; i++) kit.box('metal', [0.09, height, size], [(i / 6 - 0.5) * (size - 0.09), 0, 0], { shade: 0.95 + (i % 2) * 0.12 });
    kit.box('roof', [size + 0.08, 0.2, size + 0.08], [0, height, 0], { round: 0.05 });
    kit.post('chip', [size * 0.42, 0.03], [0, height + 0.19, 0], { sides: 16 });
    kit.moving({ at: [0, height + 0.22, 0] }, (fan) => {
      fan.post('trace', [size * 0.1, 0.06], [0, 0, 0], { sides: 8, glow: busy ? 0.7 : 0 });
      for (let i = 0; i < 5; i++) fan.group({ turn: (i / 5) * Math.PI * 2 }, () => fan.box('wall', [size * 0.17, 0.025, size * 0.3], [0, 0.01, size * 0.23], { lean: 0.35 }));
    }, (fan, t) => {
      fan.rotation.y = busy ? t * 5 : 0.4;
    });
  });
}

/** @param {Kit} kit @param {Point} at @param {number} radius @param {number} height @param {string} [color] */
function capacitor(kit, [x, y, z], radius, height, color = 'roof') {
  kit.post('chip', [radius * 1.08, 0.07], [x, y, z], { sides: 12 });
  kit.post(color, [radius, height], [x, y + 0.05, z], { sides: 12 });
  kit.post('metal', [radius * 0.9, 0.03], [x, y + 0.05 + height, z], { sides: 12, shade: 1.15 });
  kit.box('chip', [radius * 1.1, 0.012, 0.03], [x, y + 0.08 + height, z]);
}

/** @type {((kit: Kit, level: number, busy: boolean) => void)[]} */
const halls = [
  // A block of servers.
  (kit, level, busy) => {
    chip(kit, [0, 0, 0], [3.1, 0.26, 2.9]);
    rack(kit, [-0.65, 0.24, -0.6], [1.35, 1.25], level + 1, busy);
    if (level >= 2) rack(kit, [0.85, 0.24, -0.5], [1.2, 1.1], level, busy);
    if (level >= 3) rack(kit, [-0.55, 0.24, 0.85], [1.3, 0.95], level - 2, busy);
    if (level >= 4) cooler(kit, [0.9, 0.24, 0.85], 1.05, 0.55, busy);
    if (level >= 5) {
      kit.bar('metal', [-0.65, 3.4, -0.6], [-0.65, 4.7, -0.6], 0.06);
      kit.ring('trace', [0.36, 0.05], [-0.65, 4.1, -0.6], { glow: 0.8 });
      kit.ring('trace', [0.22, 0.05], [-0.65, 4.45, -0.6], { glow: 0.8 });
    }
  },
  // A processor under a tall cooler.
  (kit, level, busy) => {
    chip(kit, [0, 0, 0], [3.2, 0.3, 3]);
    kit.box('trace', [2.4, 0.03, 2.2], [0, 0.3, 0], { glow: busy ? 0.5 : 0 });
    kit.box('metal', [2.1, 0.12, 1.9], [0, 0.31, 0]);
    cooler(kit, [-0.2, 0.42, -0.2], 1.75, 0.6 + level * 0.42, busy);
    if (level >= 2) capacitor(kit, [1.25, 0.28, 0.95], 0.27, 0.85);
    if (level >= 3) capacitor(kit, [0.55, 0.28, 1.15], 0.27, 1.05, 'roof.1');
    if (level >= 3) capacitor(kit, [-0.15, 0.28, 1.15], 0.27, 0.8, 'roof.2');
    if (level >= 4) rack(kit, [1.2, 0.28, -0.7], [0.8, 1.2], 4, busy);
    if (level >= 5) {
      kit.group({ at: [-0.2, 0.42 + 0.6 + 5 * 0.42 + 0.3, -0.2] }, () => {
        for (const [x, z] of [[-0.8, 0.8], [0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) kit.bar('metal', [x, 0, z], [x * 0.55, 0.95, z * 0.55], 0.06);
        kit.box('wall', [1.15, 0.24, 1.15], [0, 0.9, 0], { round: 0.05 });
        kit.dome('trace', [0.42, 0.42], [0, 1.12, 0], { sides: 14, detail: 4, glow: busy ? 0.55 : 0 });
      });
    }
  },
  // Memory: cards that stand in a row.
  (kit, level, busy) => {
    chip(kit, [0, 0, 0], [3.1, 0.24, 2.9]);
    for (let i = 0; i < level + 1; i++) {
      const x = i * 0.44 - 1.2;
      const tall = 1.25 + ((i * 7) % 4) * 0.42;
      kit.box('chip', [0.24, 0.24, 2.2], [x, 0.22, -0.2], { shade: 1.25 });
      kit.box('roof', [0.1, tall, 2.05], [x, 0.4, -0.2]);
      kit.box('ember', [0.12, 0.09, 1.95], [x, 0.4, -0.2]);
      for (let k = 0; k < 3; k++) {
        kit.box('chip', [0.07, tall * 0.5, 0.46], [x + 0.08, 0.6, k * 0.62 - 0.82]);
        kit.box(busy ? 'trace' : 'glass', [0.02, 0.07, 0.3], [x + 0.13, 0.6 + tall * 0.36, k * 0.62 - 0.82], busy ? { glow: 1, blink: 0.25 + ((i + k) % 4) * 0.17 } : {});
      }
      kit.box(busy ? 'trace' : 'metal', [0.12, 0.05, 2.05], [x, 0.38 + tall, -0.2], { glow: busy ? 0.7 : 0 });
    }
    if (level >= 3) capacitor(kit, [0.95, 0.22, 1.15], 0.24, 0.7, 'roof.2');
    if (level >= 4) capacitor(kit, [0.3, 0.22, 1.2], 0.24, 0.9, 'roof.3');
    if (level >= 5) cooler(kit, [1.1, 1.35 + 0.9, -0.2], 1, 0.3, busy);
  },
];
/** How high each level reaches, for the printer. */
const heights = [1.9, 2.4, 2.9, 3.4, 4];

/** What lies on a small spot, and on a large one. */
const small = [
  (/** @type {Kit} */ kit) => capacitor(kit, [0, 0, 0], 0.3, kit.random(0.7, 1.2)),
  (/** @type {Kit} */ kit) => {
    capacitor(kit, [-0.22, 0, 0], 0.22, 0.6);
    capacitor(kit, [0.28, 0, 0.1], 0.22, 0.85, 'roof.1');
  },
  // A resistor with its coloured rings.
  (/** @type {Kit} */ kit) => {
    for (const x of [-0.68, 0.68]) kit.bar('metal', [x, 0, 0], [x, 0.36, 0], 0.06);
    kit.bar('metal', [-0.68, 0.34, 0], [0.68, 0.34, 0], 0.06);
    kit.bar('sand', [-0.45, 0.34, 0], [0.45, 0.34, 0], 0.3, { sides: 9 });
    ['roof.1', 'chip', 'ember', 'roof.2'].forEach((color, i) => kit.bar(color, [i * 0.19 - 0.3, 0.34, 0], [i * 0.19 - 0.23, 0.34, 0], 0.32, { sides: 9 }));
  },
  // A light.
  (/** @type {Kit} */ kit) => {
    const color = kit.pick(['trace', 'roof.1', 'ember']);
    for (const x of [-0.08, 0.08]) kit.bar('metal', [x, 0, 0], [x, 0.36, 0], 0.04);
    kit.post(color, [0.2, 0.3], [0, 0.36, 0], { sides: 10, lit: color });
    kit.dome(color, [0.2, 0.2], [0, 0.66, 0], { sides: 10, lit: color });
    kit.light(color, 1.5, [0, 0.5, 0], { strength: 0.6, halo: 0.6, day: 0 });
  },
  (/** @type {Kit} */ kit) => chip(kit, [0, 0, 0], [0.95, 0.24, 0.62]),
];
const large = [
  // A coil.
  (/** @type {Kit} */ kit) => {
    kit.box('chip', [2.6, 0.14, 2.6], [0, 0, 0], { round: 0.05 });
    kit.ring('soil', [0.95, 0.62], [0, 0.42, 0], { sides: 22 });
    for (let i = 0; i < 16; i++) kit.group({ turn: (i / 16) * Math.PI * 2 }, () => kit.box('ember', [0.13, 0.66, 0.72], [0, 0.12, 0.97], { round: 0.1 }));
  },
  // An empty socket.
  (/** @type {Kit} */ kit) => {
    kit.box('chip', [2.9, 0.16, 2.9], [0, 0, 0], { round: 0.05 });
    for (const [x, z, w, d] of [[0, 1.3, 2.9, 0.3], [0, -1.3, 2.9, 0.3], [1.3, 0, 0.3, 2.9], [-1.3, 0, 0.3, 2.9]]) kit.box('wall', [w, 0.34, d], [x, 0, z], { round: 0.04 });
    for (let i = 0; i < 49; i++) kit.box('ember', [0.12, 0.1, 0.12], [(i % 7) * 0.32 - 0.96, 0.15, Math.floor(i / 7) * 0.32 - 0.96], { shade: 0.9 });
  },
  // A row of capacitors.
  (/** @type {Kit} */ kit) => {
    for (let i = 0; i < 6; i++) capacitor(kit, [(i % 3) * 0.85 - 0.85, 0, Math.floor(i / 3) * 0.9 - 0.45], 0.34, kit.random(0.8, 1.6), `roof.${i % 4}`);
  },
  // A fan that keeps the place cool.
  (/** @type {Kit} */ kit) => {
    kit.box('wall', [2.5, 0.16, 2.5], [0, 0, 0], { round: 0.05 });
    kit.ring('metal', [1.05, 0.3], [0, 0.26, 0], { sides: 24 });
    kit.post('chip', [0.98, 0.03], [0, 0.15, 0], { sides: 20 });
    kit.moving({ at: [0, 0.3, 0] }, (fan) => {
      fan.post('trace', [0.24, 0.14], [0, 0, 0], { sides: 12, lit: 'trace' });
      for (let i = 0; i < 7; i++) fan.group({ turn: (i / 7) * Math.PI * 2 }, () => fan.box('wall', [0.36, 0.03, 0.66], [0, 0.05, 0.56], { lean: 0.42 }));
    }, (fan, t) => {
      fan.rotation.y = t * 1.6;
    });
  },
];

export const circuit = defineWorld({
  id: 'circuit',
  shape: 'square',
  around: 'grid',
  air: { day: 'none', night: 'sparks' },
  travel: { wagon: 'road', roamer: 'road' },
  light: { from: [-0.5, 0.8, 0.56], sky: 1.06 },
  day: {
    ground: '#dfe9ee', meadow: '#eef4f7', soil: '#a9bcc9', rock: '#b9c7d2', stone: '#c9d5dd', sand: '#e6cfa6', path: '#f6fafc',
    shallow: '#9fd2e4', water: '#cfdee7', deep: '#b9ccd8', foam: '#1fa6d8',
    chip: '#2f3d52', wall: '#f7fafc', metal: '#9fb0be', wood: '#8fa3b5', beam: '#516379', door: '#0f8fc4', glass: '#54708a',
    trace: '#13a9e0', roof: ['#16a5a3', '#ef5da8', '#f5a623', '#6c63e0'], accent: '#13a9e0', leaf: ['#22b573', '#1d9e8a', '#7ccf5f'],
    ember: '#f0b63f', cloth: ['#ffffff', '#ffd3e8', '#c9efff'], helmet: '#f5b81f', skin: ['#dfe7ee', '#c8d4de', '#f2f6f9'],
    haze: '#e4eef3', panel: '#1c2838', smoke: '#c5d3de',
  },
  night: {
    ground: '#132238', meadow: '#182b45', soil: '#0c1829', rock: '#1a2a42', stone: '#233755', sand: '#54506a', path: '#1b3150',
    shallow: '#1787b8', water: '#0a1526', deep: '#060c18', foam: '#7ff2ff',
    chip: '#0a1220', wall: '#3a4d6d', metal: '#3b5070', wood: '#30455f', beam: '#1d2b42', door: '#0f6f9c', glass: '#0d1a2c',
    trace: '#1edcff', roof: ['#0f8f96', '#b5307f', '#b87420', '#4b41b8'], leaf: ['#187a5a', '#146e68', '#45804a'],
    cloth: ['#7b8cab', '#8a6585', '#5d8ba3'], skin: ['#7c8fae', '#6b7d9b', '#8fa2c0'],
    haze: '#0a1426', panel: '#0a1322', sun: '#9fc0ff', sky: '#5f8dff', light: '#8fe9ff',
  },
  parts: {
    ground(kit, { wild }) {
      kit.tile('metal', 0.14, -0.98, { grow: 0.22, shade: 0.9 });
      kit.tile('soil', 0.62, -0.86, { grow: 0.02 });
      kit.tile('trace', 0.07, -0.42, { grow: 0.05, glow: 0.45 });
      kit.tile('ground', 0.26, -0.26, { grow: 0.12, round: 0.08 });
      // Traces run over the board from pad to pad.
      for (let i = 0; i < 7; i++) {
        const [x, z] = [Math.round(kit.random(-7, 7)) * 0.55, Math.round(kit.random(-7, 7)) * 0.55];
        const [dx, dz] = kit.pick([[1, 0], [0, 1], [-1, 0], [0, -1]]);
        const far = Math.min(kit.random(1.2, 3.4), 4.1 - Math.max(dx * x, dz * z));
        if (far < 0.6) continue;
        const bend = kit.pick([-1, 1]) * 0.55;
        const [ex, ez] = [x + dx * far, z + dz * far];
        const [fx, fz] = [ex + dx * 0.4 + dz * bend, ez + dz * 0.4 + dx * bend];
        const inside = Math.max(Math.abs(fx), Math.abs(fz)) < 4.4;
        kit.bar('trace', [x, 0.005, z], [ex, 0.005, ez], 0.07, { lit: 'trace' });
        if (inside) kit.bar('trace', [ex, 0.005, ez], [fx, 0.005, fz], 0.07, { lit: 'trace' });
        for (const [px, pz] of [[x, z], inside ? [fx, fz] : [ex, ez]]) kit.post('metal', [0.12, 0.05], [px, 0, pz], { sides: 10 });
      }
      for (const [x, z] of [[-4, 4], [4, 4], [4, -4], [-4, -4]]) {
        kit.post('metal', [0.3, 0.04], [x, 0, z], { sides: 14 });
        kit.post('chip', [0.17, 0.05], [x, 0, z], { sides: 12 });
      }
      if (wild) return;
      kit.box('path', [4.6, 0.04, 4.5], [-0.6, 0, -0.6], { round: 0.02 });
      kit.box('path', [3.4, 0.045, 3.4], [1.2, 0, 1.2], { round: 0.02, shade: 0.97 });
      for (let i = 0; i < 6; i++) kit.box('ember', [0.12, 0.05, 0.5], [i * 0.24 + 0.55, 0.01, 2.75], { lit: 'ember' });
    },

    bridge(kit, { length }) {
      // A ribbon cable.
      const long = length + 1;
      kit.box('chip', [1.2, 0.2, 0.3], [0, 0.02, -0.5]);
      kit.box('chip', [1.2, 0.2, 0.3], [0, 0.02, long - 0.5]);
      ['roof.0', 'roof.1', 'roof.2', 'roof.3', 'trace'].forEach((color, i) => {
        const x = i * 0.2 - 0.4;
        for (let k = 0; k < 6; k++) {
          const spot = (/** @type {number} */ share) => /** @type {Point} */ ([x, 0.1 + Math.sin(share * Math.PI) * 0.4, share * long - 0.5]);
          kit.bar(color, spot(k / 6), spot((k + 1) / 6), 0.17);
        }
        const share = (i + 1) / 6;
        kit.ball('light', 0.055, [x, 0.27 + Math.sin(share * Math.PI) * 0.4, share * long - 0.5], { detail: 0, glow: 1, blink: 0.4 });
      });
    },

    wild(kit, { room }) {
      kit.pick(room > 1.6 ? large : small)(kit);
    },

    landmark(kit) {
      // The processor that everything runs on, with its thoughts above it.
      chip(kit, [0, 0, 0], [4.2, 0.34, 4.2]);
      kit.box('trace', [3.5, 0.03, 3.5], [0, 0.34, 0], { glow: 0.6 });
      kit.box('metal', [3.2, 0.16, 3.2], [0, 0.35, 0], { round: 0.05 });
      kit.box('chip', [2.2, 0.14, 2.2], [0, 0.5, 0], { round: 0.04 });
      for (let i = 0; i < 16; i++) {
        const [x, z] = [(i % 4) * 0.46 - 0.69, Math.floor(i / 4) * 0.46 - 0.69];
        kit.box('trace', [0.3, 0.05, 0.3], [x, 0.63, z], { glow: 0.9, blink: 0.12 + ((i * 7) % 5) * 0.07 });
      }
      kit.moving({ at: [0, 2.5, 0] }, (core) => {
        core.ball('trace', 0.62, [0, 0, 0], { detail: 1, glow: 0.75 });
        core.ring('light', [1.15, 0.07], [0, 0, 0], { sides: 28, glow: 0.9 });
        core.group({ tilt: 1.1 }, () => core.ring('roof.1', [1.4, 0.07], [0, 0, 0], { sides: 30, glow: 0.9 }));
        core.group({ lean: 1.2 }, () => core.ring('ember', [1.65, 0.06], [0, 0, 0], { sides: 32, glow: 0.8 }));
      }, (core, t) => {
        core.rotation.y = t * 0.3;
        core.rotation.x = Math.sin(t * 0.21) * 0.3;
        core.position.y = Math.sin(t * 0.8) * 0.12;
      });
      kit.light('trace', 6.5, [0, 2, 0], { strength: 1.2, halo: 3.4, day: 0.12 });
    },

    keepsake(kit) {
      kit.box('chip', [0.9, 0.12, 0.7]);
      kit.box('roof', [0.7, 0.5, 0.5], [0, 0.12, 0], { round: 0.05 });
      kit.box('wall', [0.56, 0.05, 0.36], [0, 0.61, 0], { round: 0.02 });
      kit.box('trace', [0.42, 0.1, 0.03], [0, 0.3, 0.25], { lit: 'trace' });
      kit.box('trace', [0.03, 0.1, 0.24], [0.35, 0.3, 0], { lit: 'trace' });
      kit.light('trace', 1.2, [0.3, 0.3, 0.4], { strength: 0.6, day: 0 });
    },

    hall(kit, { level, busy }) {
      kit.shade([5, 4.8], [0.1, 0.05, 0.1], 0.38);
      kit.pick(halls)(kit, level, busy);
      if (!busy) return;
      kit.light('trace', 4.4, [0.6, 1, 2.6], { strength: 0.7, day: 0 });
      kit.light('trace', 4, [2.7, 1, 0], { strength: 0.6, day: 0 });
    },

    works(kit, { level }) {
      // A printer that lays down the hall, one line at a time.
      const top = heights[level - 1] + 1.1;
      for (const [x, z] of [[-1.95, 1.95], [1.95, 1.95], [1.95, -1.95], [-1.95, -1.95]]) {
        kit.box('chip', [0.36, 0.16, 0.36], [x, 0, z]);
        kit.box('helmet', [0.15, top, 0.15], [x, 0, z]);
        for (let y = 0.5; y < top; y += 0.6) kit.box('chip', [0.17, 0.12, 0.17], [x, y, z]);
      }
      for (const z of [-1.95, 1.95]) kit.box('helmet', [4.05, 0.16, 0.16], [0, top, z]);
      kit.moving({ at: [0, top, 0] }, (beam) => {
        beam.box('metal', [0.16, 0.16, 3.9], [0, 0.12, 0]);
      }, (beam, t) => {
        beam.position.x = Math.sin(t * 0.5) * 1.25;
      });
      kit.moving({ at: [0, top, 0] }, (head) => {
        head.box('helmet', [0.46, 0.4, 0.46], [0, -0.1, 0], { round: 0.05 });
        head.cone('metal', [0.14, 0.3], [0, -0.1, 0], { tilt: Math.PI, sides: 8 });
        head.bar('trace', [0, -0.4, 0], [0, -1.05, 0], 0.045, { glow: 1 });
        head.ball('light', 0.1, [0, -1.05, 0], { detail: 0, glow: 1, blink: 3 });
        head.light('trace', 2.4, [0, -1, 0], { strength: 1, halo: 0.9, day: 0.2 });
      }, (head, t) => {
        head.position.set(Math.sin(t * 0.5) * 1.25, 0, Math.sin(t * 1.7) * 1.2);
      });
      for (let i = 0; i < 4; i++) kit.group({ at: [2.75, 0.17 + (i % 2) * 0.36, i < 2 ? 0.7 : 1.5] }, () => kit.post(`roof.${i}`, [0.3, 0.3], [0, -0.15, 0], { sides: 14 }));
    },

    tower(kit) {
      // A scanner that reads everything again.
      kit.shade([2.4, 2.4], [0, 0.05, 0], 0.35);
      chip(kit, [0, 0, 0], [1.5, 0.26, 1.5]);
      for (const [x, z] of [[-0.42, 0.42], [0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) kit.bar('metal', [x, 0.24, z], [x * 0.5, 3.4, z * 0.5], 0.11);
      for (const y of [1, 1.9, 2.75]) kit.box('reviewing', [0.95 - y * 0.15, 0.13, 0.95 - y * 0.15], [0, y, 0], { glow: 0.6 });
      kit.box('wall', [0.72, 0.26, 0.72], [0, 3.36, 0], { round: 0.05 });
      kit.light('reviewing', 2.4, [0, 3.9, 0], { strength: 0.6, halo: 1.2, day: 0.25 });
      kit.moving({ at: [0, 3.62, 0] }, (dish) => {
        dish.post('metal', [0.14, 0.3], [0, 0, 0], { sides: 10 });
        dish.group({ at: [0, 0.62, 0.1], tilt: 1.15 }, () => {
          dish.spun('wall', [[0.08, 0], [0.5, 0.14], [0.74, 0.36], [0.68, 0.36], [0.44, 0.18], [0.001, 0.08]], [0, 0, 0], { sides: 16 });
          dish.bar('metal', [0, 0.05, 0], [0, 0.6, 0], 0.05);
          dish.ball('reviewing', 0.11, [0, 0.64, 0], { detail: 1, glow: 1 });
        });
        dish.ray('reviewing', [11, 3.4], [0, 0.7, 0.5], { tilt: 0.42, strength: 1.5, day: 0.6 });
      }, (dish, t) => {
        dish.rotation.y = t * 0.45;
      });
    },

    signal(kit) {
      // A siren on a mast.
      kit.pulse('waiting', 3.4, [0, 0.1, 0]);
      chip(kit, [0, 0, 0], [1.35, 0.26, 1.35]);
      kit.box('waiting', [1.05, 0.1, 1.05], [0, 0.25, 0], { glow: 0.7 });
      kit.post('metal', [0.17, 1.9, 0.13], [0, 0.3, 0], { sides: 8 });
      for (let i = 0; i < 3; i++) kit.post(i % 2 ? 'wall' : 'waiting', [0.2, 0.26], [0, 0.7 + i * 0.4, 0], { sides: 8, glow: i % 2 ? 0 : 0.6 });
      kit.post('chip', [0.52, 0.16], [0, 2.15, 0], { sides: 14 });
      kit.dome('waiting', [0.46, 0.66], [0, 2.3, 0], { sides: 14, detail: 4, glow: 1 });
      kit.light('waiting', 8.5, [0, 2.6, 0], { strength: 1.5, halo: 2.2, day: 0.35, flicker: 0.1 });
      for (const turn of [0, Math.PI]) {
        kit.moving({ at: [0, 2.6, 0], turn }, (beam) => {
          beam.ray('waiting', [6, 3.2], [0, 0, 0], { tilt: 0.3, strength: 1.3, day: 0.7 });
        }, (beam, t) => {
          beam.rotation.y = t * 1.3;
        });
      }
      // The sign above it.
      kit.moving({ at: [0, 4.2, 0] }, (sign) => {
        sign.post('waiting', [0.17, 0.85, 0.27], [0, 0, 0], { sides: 4, glow: 1 });
        sign.box('waiting', [0.28, 0.26, 0.28], [0, -0.42, 0], { glow: 1 });
      }, (sign, t) => {
        sign.rotation.y = t * 0.9;
        sign.position.y = Math.sin(t * 2.2) * 0.12;
      });
    },

    bunting(kit) {
      // A row of lights that runs around the corner.
      const spots = /** @type {[number, number][]} */ ([...Array.from({ length: 8 }, (_, i) => [i * 0.68 - 2.1, 2.7]), ...Array.from({ length: 5 }, (_, i) => [2.66, 2.02 - i * 0.68])]);
      spots.forEach(([x, z], i) => {
        kit.post('metal', [0.05, 0.42], [x, 0, z], { sides: 6 });
        kit.ball(i % 2 ? 'ready' : 'light', 0.13, [x, 0.5, z], { detail: 1, glow: 1, blink: 0.5 });
      });
      for (const [x, z] of [[-2.1, 2.7], [2.66, 2.7], [2.66, -0.7]]) {
        kit.box('chip', [0.4, 0.14, 0.4], [x, 0, z]);
        kit.box('metal', [0.12, 2, 0.12], [x, 0.1, z]);
        kit.moving({ at: [x, 2.45, z] }, (coin) => {
          coin.post('ready', [0.36, 0.09], [0, 0, -0.04], { sides: 16, tilt: TURN, glow: 0.8 });
          coin.bar('wall', [-0.16, 0.02, 0.07], [-0.04, -0.12, 0.07], 0.07);
          coin.bar('wall', [-0.04, -0.12, 0.07], [0.19, 0.15, 0.07], 0.07);
        }, (coin, t) => {
          coin.rotation.y = Math.PI / 4 + Math.sin(t * 0.9) * 0.7;
        });
        kit.light('ready', 2.4, [x, 2.4, z], { strength: 0.8, halo: 1, day: 0.06 });
      }
      kit.light('ready', 4.6, [0.8, 1, 2.8], { strength: 0.6, day: 0.05 });
    },

    flag(kit) {
      // A tick, drawn in light.
      kit.post('chip', [0.62, 0.18], [2.1, 0, 2.1], { sides: 14 });
      kit.post('done', [0.46, 0.05], [2.1, 0.17, 2.1], { sides: 14, glow: 0.8 });
      kit.moving({ at: [2.1, 2.1, 2.1], turn: Math.PI / 4 }, (tick) => {
        tick.bar('done', [-0.62, 0.05, 0], [-0.18, -0.45, 0], 0.2, { glow: 0.7 });
        tick.bar('done', [-0.22, -0.45, 0], [0.7, 0.72, 0], 0.2, { glow: 0.7 });
        tick.ring('done', [1.1, 0.06], [0, -1.35, 0], { sides: 26, glow: 0.6 });
      }, (tick, t) => {
        tick.rotation.y = Math.sin(t * 0.5) * 0.5;
        tick.position.y = Math.sin(t * 1.1) * 0.08;
      });
      kit.light('done', 3.4, [2.1, 1.6, 2.1], { strength: 0.7, halo: 2, day: 0.06 });
    },

    ruin(kit, { level }) {
      kit.shade([4.6, 4.2], [0.1, 0.05, 0.1], 0.5);
      chip(kit, [0, 0, 0], [3.1, 0.24, 2.9]);
      kit.box('failed', [2.5, 0.03, 0.09], [0.1, 0.24, 0.2], { turn: 0.5, glow: 0.7, blink: 0.35 });
      kit.box('failed', [1.3, 0.03, 0.08], [0.6, 0.24, -0.3], { turn: -0.7, glow: 0.7, blink: 0.35 });
      kit.group({ at: [-0.7, 0.1, -0.6], lean: 0.24, tilt: -0.1 }, () => {
        for (let i = 0; i < Math.min(3, level + 1); i++) kit.box('wall', [1.25, 0.44, 1.15], [i * 0.1, i * 0.48, 0], { round: 0.04, turn: i * 0.14, shade: 0.62 });
      });
      kit.box('wall', [1.1, 0.42, 1], [1, 0.22, 0.75], { round: 0.04, turn: 0.6, tilt: 0.35, shade: 0.6 });
      kit.bar('metal', [-0.3, 0.2, 1], [0.9, 1.5, -0.5], 0.09, { shade: 0.7 });
      for (let i = 0; i < 13; i++) {
        const size = kit.random(0.12, 0.3);
        kit.box(i % 3 ? 'chip' : 'roof', [size, size * 0.6, size], [kit.random(-1.5, 1.9), kit.random(0.2, 0.3), kit.random(-0.9, 1.9)], { turn: i, tilt: 0.5 });
      }
      kit.smoke('chip', [-0.4, 0.8, -0.4], { size: 0.34, height: 3, count: 5, speed: 0.09 });
      for (const [x, z] of [[2.3, 1.2], [1.2, 2.4]]) {
        kit.cone('failed', [0.24, 0.56], [x, 0.04, z], { sides: 10 });
        kit.post('wall', [0.17, 0.1, 0.13], [x, 0.24, z], { sides: 10 });
        kit.box('chip', [0.56, 0.05, 0.56], [x, 0, z]);
      }
      kit.light('failed', 3.4, [0.3, 0.6, 0.5], { strength: 0.7, day: 0.08, flicker: 0.3 });
    },

    home(kit, { index, awake }) {
      // A charging dock.
      kit.shade([1.5, 1.5], [0, 0.05, 0], 0.3);
      kit.box('chip', [1.05, 0.12, 0.95], [0, 0, 0], { round: 0.03 });
      if (index % 3 === 1) {
        kit.post('crew', [0.42, 0.62], [0, 0.1, -0.05], { sides: 14 });
        kit.dome('crew', [0.42, 0.3], [0, 0.72, -0.05], { sides: 14, detail: 3 });
        kit.box('chip', [0.38, 0.48, 0.1], [0, 0.12, 0.36], { lit: awake ? 'trace' : false });
      } else {
        kit.box('crew', [0.9, 0.7, 0.7], [0, 0.1, -0.05], { round: 0.1 });
        kit.box('wall', [0.7, 0.06, 0.5], [0, 0.79, -0.05], { round: 0.02 });
        kit.box('chip', [0.44, 0.5, 0.08], [0, 0.12, 0.29], { lit: awake ? 'trace' : false });
      }
      kit.bar('metal', [0.36, 0.7, -0.25], [0.36, 1.25, -0.25], 0.035);
      kit.ball('trace', 0.07, [0.36, 1.28, -0.25], { detail: 0, glow: awake ? 1 : 0 });
      if (awake) kit.light('trace', 1.7, [0.1, 0.4, 0.7], { strength: 0.9, halo: 0.4, day: 0 });
    },

    worker(kit, { role, index }) {
      // A small robot.
      const body = role === 'clearer' ? 'vest' : role === 'reviewer' ? 'wall' : 'crew';
      for (const side of [-0.13, 0.13]) kit.box('chip', [0.13, 0.13, 0.3], [side, 0, 0], { round: 0.03 });
      kit.box(body, [0.36, 0.34, 0.28], [0, 0.13, 0], { round: 0.06 });
      kit.box('chip', [0.2, 0.1, 0.03], [0, 0.26, 0.14]);
      for (const side of [-1, 1]) kit.bar('metal', [side * 0.19, 0.38, 0], [side * 0.27, 0.2, 0.12], 0.07);
      kit.box('wall', [0.34, 0.27, 0.27], [0, 0.52, 0], { round: 0.07 });
      kit.box('panel', [0.27, 0.15, 0.03], [0, 0.58, 0.135]);
      const eyes = role === 'clearer' ? 'waiting' : role === 'reviewer' ? 'reviewing' : 'trace';
      for (const side of [-0.065, 0.065]) kit.box(eyes, [0.05, 0.07, 0.02], [side, 0.62, 0.152], { glow: 1 });
      if (role === 'clearer') {
        kit.dome('helmet', [0.2, 0.14], [0, 0.77, 0], { sides: 10 });
        kit.bar('metal', [0.27, 0.1, 0.14], [0.27, 0.9, 0.06], 0.05).box('metal', [0.3, 0.08, 0.08], [0.27, 0.86, 0.06]);
      } else {
        kit.bar('metal', [0.08, 0.78, 0], [0.08, 0.95, 0], 0.025);
        kit.ball(role === 'reviewer' ? 'reviewing' : 'crew', 0.05, [0.08, 0.98, 0], { detail: 0, glow: 0.8 });
      }
      if (role === 'crew' && index === 1) kit.box('metal', [0.3, 0.24, 0.12], [0, 0.16, -0.2], { round: 0.03 });
      if (role === 'crew' && index === 2) kit.box('chip', [0.24, 0.12, 0.24], [0, 0.2, 0.27]);
    },

    wagon(kit, { cargo }) {
      // A tug that follows the traces.
      kit.group({ at: [0, BOARD, 0] }, () => {
        kit.box('chip', [1.05, 0.22, 2.6], [0, 0.08, 0], { round: 0.06 });
        for (const x of [-0.5, 0.5]) kit.box('trace', [0.05, 0.08, 2.4], [x, 0.14, 0], { glow: 0.9 });
        kit.box('vest', [0.95, 0.12, 1.5], [0, 0.3, 0.45], { round: 0.03 });
        kit.box('vest', [0.95, 0.72, 0.75], [0, 0.3, -0.85], { round: 0.1 });
        kit.box('panel', [0.72, 0.28, 0.06], [0, 0.6, -0.48]);
        for (const x of [-0.17, 0.17]) kit.box('waiting', [0.11, 0.11, 0.03], [x, 0.68, -0.445], { glow: 1 });
        kit.ball('waiting', 0.1, [0, 1.08, -0.85], { detail: 0, glow: 1, blink: 0.8 });
        kit.light('waiting', 2.2, [0, 0.8, 0], { strength: 0.6, halo: 0.6, day: 0.2 });
        if (cargo === 'rubble') {
          for (let i = 0; i < 11; i++) {
            const size = kit.random(0.2, 0.36);
            kit.box(['chip', 'wall', 'metal', 'roof'][i % 4], [size, size * 0.6, size], [kit.random(-0.3, 0.3), 0.42 + (i > 6 ? 0.17 : 0), kit.random(-0.1, 1)], { turn: i, tilt: 0.3 });
          }
        } else if (cargo === 'keepsake') kit.group({ at: [0, 0.42, 0.45] }, () => kit.part('keepsake'));
        else kit.box('metal', [0.6, 0.3, 0.5], [0, 0.42, 0.4], { round: 0.04 });
      });
    },

    roamer(kit, { index }) {
      // A packet of data on its way through.
      kit.group({ at: [0, BOARD + 0.12, 0] }, () => {
        for (let i = 0; i < 4; i++) {
          const color = i ? `roof.${(index + i) % 4}` : 'trace';
          kit.box('chip', [0.72, 0.16, 0.62], [0, 0, -i * 0.78]);
          kit.box(color, [0.56, 0.44, 0.5], [0, 0.14, -i * 0.78], { round: 0.06, glow: 0.4 });
          if (i) kit.box('metal', [0.1, 0.06, 0.2], [0, 0.05, 0.39 - i * 0.78]);
        }
        kit.box('light', [0.4, 0.1, 0.03], [0, 0.3, 0.26], { glow: 1 });
        kit.light('trace', 2.6, [0, 0.5, 0.2], { strength: 0.9, halo: 0.9, day: 0.05 });
      });
    },
  },
});
