/**
 * Letters that people live in. A place called "N" gets a hall in the shape of an N: five storeys of
 * timber and plaster that grow with its progress, with tiles on top once it is finished.
 *
 * Every letter is made of strokes, and every stroke is a wall that may lean. That is all it takes
 * for a whole alphabet, because a storey of a stroke is always a wall with a flat top.
 */

import { cove } from '../src/worlds/cove.js';

/** @typedef {import('../src/kit.js').Kit} Kit */
/** @typedef {import('../src/kit.js').Point} Point */
/** @typedef {[number, number, number, number, number, number]} Stroke left and right at its foot, left and right at its top, and the storeys it runs from and to */
/** @typedef {{ left: number, right: number, at: number, kind: 'gable' | 'hip' | 'flat' }} Roof */

const TURN = Math.PI / 2;
/** How tall a storey is, and how deep a letter. */
const STOREY = 1.5;
const DEEP = 2;
const FRONT = DEEP / 2;
const STOREYS = 5;
const TALL = STOREY * STOREYS;

/** Letters stand at the back of their plot and face the viewer. That leaves the front to the crew. */
const stand = (/** @type {Kit} */ kit, /** @type {(kit: Kit) => void} */ draw) =>
  kit.group({ at: [-0.36, 0, -0.78], turn: Math.PI / 4, scale: 1.2 }, draw);

/** A wall that goes straight up. @param {number} left @param {number} right @param {number} [from] @param {number} [to] @returns {Stroke} */
const wall = (left, right, from = 0, to = STOREYS) => [left, right, left, right, from, to];

/** @type {Record<string, Stroke[]>} */
const alphabet = {
  A: [[-3.3, -1.5, -0.9, 0.9, 0, 5], [1.5, 3.3, -0.9, 0.9, 0, 5], [-1.6, 1.6, -1.2, 1.2, 1, 2]],
  B: [wall(-2.8, -1), [-1, 2.2, -1, 2.9, 0, 1], wall(1.1, 2.9, 1, 2), wall(-1, 2.5, 2, 3), wall(0.9, 2.7, 3, 4), [-1, 2.7, -1, 2, 4, 5]],
  C: [[-2.2, 2.7, -3, 2.9, 0, 1], wall(-3, -1.2, 1, 4), [-3, 2.9, -2.2, 2.7, 4, 5]],
  D: [wall(-3, -1.2), [-1.2, 2, -1.2, 3, 0, 1], wall(1.2, 3, 1, 4), [-1.2, 3, -1.2, 2, 4, 5]],
  E: [wall(-2.7, -0.8), wall(-0.8, 2.8, 0, 1), wall(-0.8, 2.2, 2, 3), wall(-0.8, 2.8, 4, 5)],
  F: [wall(-2.6, -0.7), wall(-0.7, 2.2, 2, 3), wall(-0.7, 2.8, 4, 5)],
  G: [[-2.2, 2.3, -3, 3, 0, 1], wall(-3, -1.2, 1, 4), wall(1.2, 3, 1, 2), wall(0.1, 3, 2, 3), [-3, 2.9, -2.2, 2.7, 4, 5]],
  H: [wall(-3, -1.2), wall(1.2, 3), wall(-1.2, 1.2, 2, 3)],
  I: [wall(-0.95, 0.95, 1, 4), wall(-2.1, 2.1, 0, 1), wall(-2.1, 2.1, 4, 5)],
  J: [[-2.1, 1.9, -2.7, 2.7, 0, 1], wall(0.8, 2.7, 1), wall(-2.7, -0.9, 1, 2)],
  K: [wall(-2.9, -1.1), [-1.1, 0.7, 1.3, 3.1, 2, 5], [1.5, 3.3, -0.9, 0.9, 0, 3]],
  L: [wall(-2.7, -0.8), wall(-0.8, 2.8, 0, 1)],
  M: [wall(-3.9, -2.2), wall(2.2, 3.9), [-0.85, 0.85, -3.8, -2.1, 1, 5], [-0.85, 0.85, 2.1, 3.8, 1, 5]],
  N: [wall(-3.2, -1.45), wall(1.45, 3.2), [1.4, 3.1, -3.1, -1.4, 0, 5]],
  O: [[-2.35, 2.35, -3.2, 3.2, 0, 1], wall(-3.2, -1.35, 1, 4), wall(1.35, 3.2, 1, 4), [-3.2, 3.2, -2.35, 2.35, 4, 5]],
  P: [wall(-2.7, -0.9), wall(-0.9, 2.8, 2, 3), wall(1, 2.8, 3, 4), [-0.9, 2.8, -0.9, 2, 4, 5]],
  Q: [[-2.35, 3.3, -3.2, 3.2, 0, 1], wall(-3.2, -1.35, 1, 4), wall(1.35, 3.2, 1, 4), [-3.2, 3.2, -2.35, 2.35, 4, 5], [0.9, 2.6, -0.6, 1.1, 0, 2]],
  R: [wall(-2.8, -1), wall(-1, 2.7, 2, 3), wall(0.9, 2.7, 3, 4), [-1, 2.7, -1, 2, 4, 5], [1.3, 3.1, -0.3, 1.5, 0, 2]],
  S: [[-2.8, 2.1, -2.8, 2.8, 0, 1], wall(1, 2.8, 1, 2), wall(-2.7, 2.7, 2, 3), wall(-2.8, -1, 3, 4), [-2.8, 2.8, -2.1, 2.8, 4, 5]],
  T: [wall(-0.98, 0.98, 0, 4), wall(-3.3, 3.3, 4, 5)],
  U: [[-2.2, 2.2, -3.1, 3.1, 0, 1], wall(-3.1, -1.3, 1), wall(1.3, 3.1, 1)],
  V: [[-0.9, 0.9, -3.4, -1.6, 0, 5], [-0.9, 0.9, 1.6, 3.4, 0, 5]],
  W: [[-2.75, -1.05, -4.1, -2.4, 0, 5], [1.05, 2.75, 2.4, 4.1, 0, 5], [-2.75, -1.05, -0.85, 0.85, 0, 4], [1.05, 2.75, -0.85, 0.85, 0, 4]],
  X: [[-3.2, -1.4, 1.4, 3.2, 0, 5], [1.4, 3.2, -3.2, -1.4, 0, 5]],
  Y: [wall(-0.9, 0.9, 0, 2), [-0.9, 0.9, -3.3, -1.5, 2, 5], [-0.9, 0.9, 1.5, 3.3, 2, 5]],
  Z: [wall(-2.9, 2.9, 0, 1), [-2.9, -1, 1, 2.9, 1, 4], wall(-2.9, 2.9, 4, 5)],
  0: [[-1.9, 1.9, -2.6, 2.6, 0, 1], wall(-2.6, -0.9, 1, 4), wall(0.9, 2.6, 1, 4), [-2.6, 2.6, -1.9, 1.9, 4, 5]],
  1: [wall(-2, 2, 0, 1), wall(-0.7, 1, 1), wall(-1.9, -0.7, 3, 4)],
  2: [wall(-2.6, 2.6, 0, 1), wall(-2.6, -0.8, 1, 2), wall(-2.6, 2.6, 2, 3), wall(0.8, 2.6, 3, 4), [-2.6, 2.6, -2.4, 1.9, 4, 5]],
  3: [[-2.6, 1.9, -2.6, 2.6, 0, 1], wall(0.8, 2.6, 1, 2), wall(-1.6, 2.4, 2, 3), wall(0.8, 2.6, 3, 4), [-2.6, 2.6, -2.6, 1.9, 4, 5]],
  4: [wall(0.6, 2.4), wall(-2.7, -1, 2), wall(-2.7, 0.6, 1, 2)],
  5: [[-2.6, 1.9, -2.6, 2.6, 0, 1], wall(0.8, 2.6, 1, 2), wall(-2.6, 2.6, 2, 3), wall(-2.6, -0.8, 3, 4), wall(-2.6, 2.6, 4, 5)],
  6: [[-1.9, 1.9, -2.6, 2.6, 0, 1], wall(-2.6, -0.9, 1, 4), wall(0.9, 2.6, 1, 2), wall(-0.9, 2.6, 2, 3), [-2.6, 2.4, -1.9, 2.4, 4, 5]],
  7: [[-1.5, 0.3, 0.9, 2.7, 0, 4], wall(-2.7, 2.7, 4, 5)],
  8: [[-1.9, 1.9, -2.6, 2.6, 0, 1], wall(-2.6, -0.9, 1, 2), wall(0.9, 2.6, 1, 2), wall(-2.3, 2.3, 2, 3), wall(-2.6, -0.9, 3, 4), wall(0.9, 2.6, 3, 4), [-2.6, 2.6, -1.9, 1.9, 4, 5]],
  9: [wall(0.9, 2.6, 1, 4), [-2.4, 1.9, -2.4, 2.6, 0, 1], wall(-2.6, 0.9, 2, 3), wall(-2.6, -0.9, 3, 4), [-2.6, 2.6, -1.9, 1.9, 4, 5]],
};

/** Whether a sign can be built. @param {string} sign */
export const canBuild = (sign) => sign.toUpperCase() in alphabet;

/** What only one letter has. It comes with the roof. @type {Record<string, (kit: Kit) => void>} */
const extras = {
  // Somebody hung a swing from the arm.
  T(kit) {
    kit.moving({ at: [2.35, 4 * STOREY, 0.2] }, (swing) => {
      for (const x of [-0.32, 0.32]) swing.bar('beam', [x, 0, 0], [x, -3.1, 0], 0.04);
      swing.box('wood', [0.85, 0.09, 0.34], [0, -3.15, 0]);
      swing.group({ at: [0, -3.06, 0] }, () => person(swing, 'crew.2'));
    }, (swing, t) => {
      swing.rotation.x = Math.sin(t * 1.5) * 0.34;
    });
    washing(kit, [-3, 3.1 * STOREY, 0.4], [-0.98, 3.2 * STOREY, 0.4]);
  },
  // A bell hangs in the middle.
  O(kit) {
    kit.moving({ at: [0, 4 * STOREY, 0] }, (bell) => {
      bell.bar('beam', [0, 0, 0], [0, -0.95, 0], 0.09);
      bell.spun('ember', [[0.72, -2.2], [0.6, -2.03], [0.42, -1.65], [0.34, -1.2], [0.12, -0.95]], [0, 0, 0], { sides: 12 });
      bell.ball('beam', 0.15, [0, -2.23, 0]);
    }, (bell, t) => {
      bell.rotation.z = Math.sin(t * 1.1) * 0.16;
    });
  },
  W(kit) {
    washing(kit, [-2.35, 4.55 * STOREY, 0.5], [-0.5, 3.75 * STOREY, 0.5]);
    washing(kit, [0.5, 3.75 * STOREY, 0.5], [2.35, 4.55 * STOREY, 0.5]);
  },
  // The foot has room for two and an umbrella.
  L(kit) {
    kit.group({ at: [1.1, STOREY + 0.08, -0.05] }, () => {
      kit.post('beam', [0.05, 1.5]);
      kit.cone('roof.1', [1.05, 0.5], [0, 1.3, 0], { sides: 10 });
      kit.post('wood', [0.46, 0.07], [0, 0.5, 0], { sides: 10 });
      for (const x of [-0.72, 0.72]) kit.group({ at: [x, 0, 0.1], turn: x > 0 ? -TURN : TURN }, () => person(kit, x > 0 ? 'crew.4' : 'crew.0'));
    });
  },
  E(kit) {
    for (const [x, y] of [[0.1, 1], [2.3, 1], [1.7, 3]]) {
      kit.post('soil', [0.24, 0.34, 0.3], [x, y * STOREY + 0.08, 0.35], { sides: 7 });
      kit.ball('leaf', 0.42, [x, y * STOREY + 0.72, 0.35]);
    }
    kit.group({ at: [1.2, STOREY + 0.08, 0.3] }, () => person(kit, 'crew.3'));
    kit.group({ at: [0.6, 3 * STOREY + 0.08, 0.3] }, () => person(kit, 'crew.1'));
  },
};

/** The roofs of a letter: wherever a stroke ends and none goes on above it. @param {Stroke[]} strokes @returns {Roof[]} */
function roofsOf(strokes) {
  /** @type {Roof[]} */
  const roofs = [];
  for (let at = 1; at <= STOREYS; at++) {
    /** @type {[number, number][]} */
    let open = [];
    for (const [, , left, right, , to] of strokes) if (to === at) open.push([left, right]);
    // Strokes that end side by side share a roof.
    open = open.sort((a, b) => a[0] - b[0]).reduce((/** @type {[number, number][]} */ all, [left, right]) => {
      const last = all[all.length - 1];
      if (last && left <= last[1] + 0.1) last[1] = Math.max(last[1], right);
      else all.push([left, right]);
      return all;
    }, []);
    for (const stroke of strokes) {
      if (stroke[4] > at || stroke[5] <= at) continue;
      const [from, to] = reach(stroke, at);
      open = open.flatMap(([left, right]) => /** @type {[number, number][]} */ ([[left, Math.min(right, from)], [Math.max(left, to), right]]).filter(([a, b]) => b - a > 0.5));
    }
    for (const [left, right] of open) roofs.push({ left, right, at, kind: at < STOREYS - 1 ? 'flat' : right - left > 2.4 ? 'gable' : 'hip' });
  }
  return roofs;
}

/** A door in every stroke that stands on the ground, unless it is only there to join two others. @param {Stroke[]} strokes */
function doorsOf(strokes) {
  const feet = strokes.filter(([, , , , from]) => !from).map(([left, right]) => ({ middle: (left + right) / 2, wide: right - left }));
  const doors = feet.filter(({ wide }) => wide < 2.2 || feet.length === 1).map(({ middle }) => middle);
  return doors.filter((x, i) => doors.findIndex((other) => Math.abs(other - x) < 0.6) === i);
}

/** Someone who lives here and only looks on. @param {Kit} kit @param {string} color */
function person(kit, color) {
  kit.post(color, [0.2, 0.46, 0.13], [0, 0, 0], { sides: 7 });
  kit.ball('skin', 0.155, [0, 0.6, 0], { detail: 1 });
  kit.dome('trunk', [0.165, 0.14], [0, 0.63, -0.02], { sides: 7 });
}

/** A line with washing on it. @param {Kit} kit @param {Point} from @param {Point} to */
function washing(kit, from, to) {
  const spot = (/** @type {number} */ share) => /** @type {Point} */ (from.map((v, i) => v + (to[i] - v) * share - (i === 1 ? Math.sin(share * Math.PI) * 0.22 : 0)));
  const pegs = 5;
  for (let i = 0; i < pegs; i++) kit.bar('beam', spot(i / pegs), spot((i + 1) / pegs), 0.03);
  for (let i = 1; i < pegs; i++) {
    const [x, y, z] = spot(i / pegs);
    kit.group({ at: [x, y, z], sway: 0.12 }, () => kit.box(['cloth.0', 'crew.0', 'cloth.2', 'crew.1'][i % 4], [0.26, 0.4, 0.03], [0, -0.42, 0]));
  }
}

/** How far a stroke reaches at a height, in storeys. @param {Stroke} stroke @param {number} at @returns {[number, number]} */
function reach([left, right, topLeft, topRight, from, to], at) {
  const share = (at - from) / (to - from);
  return [left + (topLeft - left) * share, right + (topRight - right) * share];
}

/** A window in its frame, with flowers under some. @param {Kit} kit @param {Point} at @param {boolean} busy */
function framed(kit, at, busy) {
  kit.group({ at }, () => {
    kit.box('beam', [0.66, 0.86, 0.07]);
    kit.window([0.5, 0.7], [0, 0.08, 0.03], { lit: busy });
    kit.box('beam', [0.045, 0.7, 0.04], [0, 0.08, 0.08]);
    kit.box('beam', [0.5, 0.045, 0.04], [0, 0.46, 0.08]);
    if (!kit.chance(0.5)) return;
    kit.box('wood', [0.74, 0.14, 0.2], [0, -0.1, 0.12]);
    for (const side of [-0.24, 0, 0.24]) kit.ball('flower', 0.11, [side, 0.08, 0.13], { detail: 0 });
  });
}

/** @param {Kit} kit @param {number} x @param {boolean} busy */
function door(kit, x, busy) {
  kit.group({ at: [x, 0, FRONT] }, () => {
    kit.box('beam', [0.86, 1.18, 0.1], [0, 0.12, 0]);
    kit.box('door', [0.66, 1.06, 0.16], [0, 0.12, 0]);
    kit.box('stone', [1.1, 0.16, 0.5], [0, 0, 0.3]);
    kit.ball('ember', 0.05, [0.2, 0.62, 0.1], { detail: 0 });
    kit.ball('light', 0.1, [0.62, 1.02, 0.14], { detail: 0, lit: busy });
  });
}

/** A roof with two slopes, laid in courses. @param {Kit} kit @param {number} left @param {number} right @param {number} y */
function gable(kit, left, right, y) {
  const [long, high, half] = [right - left, 1.05, DEEP / 2 + 0.26];
  const steep = Math.atan2(high, DEEP / 2);
  const slope = half / Math.cos(steep);
  kit.group({ at: [(left + right) / 2, y, 0] }, () => {
    kit.gable('wall', [long, high, DEEP]);
    for (const side of [1, -1]) {
      for (let i = 0; i < 3; i++) {
        const middle = ((i + 0.5) / 3) * slope;
        kit.box('roof', [long + 0.44, 0.12, slope / 3 + 0.08], [0, high - Math.sin(steep) * middle + 0.03, side * Math.cos(steep) * middle], { tilt: side * (steep - 0.06), shade: 1.06 - i * 0.05 });
      }
    }
    kit.box('roof', [long + 0.54, 0.15, 0.24], [0, high + 0.04, 0], { shade: 0.85 });
  });
}

/** @param {Kit} kit @param {number} left @param {number} right @param {number} y */
function pointed(kit, left, right, y) {
  const middle = (left + right) / 2;
  kit.hip('roof', [right - left + 0.5, 1.55, DEEP + 0.5], [middle, y + 0.02, 0]);
  kit.box('roof', [right - left + 0.56, 0.12, DEEP + 0.56], [middle, y - 0.04, 0], { shade: 0.86 });
  kit.ball('ember', 0.13, [middle, y + 1.6, 0], { detail: 0 });
}

/** A flat roof to walk on, with a rail around it. @param {Kit} kit @param {number} left @param {number} right @param {number} y */
function terrace(kit, left, right, y) {
  kit.box('wood', [right - left, 0.08, DEEP + 0.04], [(left + right) / 2, y, 0], { shade: 1.08 });
  const posts = Math.max(2, Math.round((right - left) / 0.7));
  for (let i = 1; i <= posts; i++) kit.box('beam', [0.09, 0.46, 0.09], [left + ((right - left) * i) / posts - 0.06, y + 0.06, FRONT - 0.04]);
  kit.box('wood', [right - left, 0.07, 0.09], [(left + right) / 2, y + 0.48, FRONT - 0.04]);
  kit.box('wood', [0.09, 0.07, DEEP], [right - 0.06, y + 0.48, 0]);
}

/** @param {Kit} kit @param {string} letter @param {number} level @param {boolean} busy */
function house(kit, letter, level, busy) {
  const strokes = alphabet[letter];
  const [roofs, doors] = [roofsOf(strokes), doorsOf(strokes)];
  // Where a letter meets the ground, it stands on stone.
  for (const [left, right, , , from] of strokes) if (!from) kit.box('stone', [right - left + 0.24, 0.3, DEEP + 0.24], [(left + right) / 2, 0, 0]);
  doors.forEach((x) => door(kit, x, busy));
  for (let storey = 0; storey < level; storey++) {
    strokes.forEach((stroke, index) => {
      if (storey < stroke[4] || storey >= stroke[5]) return;
      const [[left, right], [topLeft, topRight]] = [reach(stroke, storey), reach(stroke, storey + 1)];
      const [y, middle] = [storey * STOREY, (left + right) / 2];
      // Strokes that cross lie a hair apart, so their walls never fight over who is in front.
      const front = FRONT - index * 0.035;
      if (left === topLeft && right === topRight) kit.box('wall', [right - left, STOREY, front * 2], [middle, y, 0]);
      else kit.slab('wall', [[left - middle, 0], [right - middle, 0], [topRight - middle, STOREY], [topLeft - middle, STOREY]], front * 2, [middle, y, front], { tilt: -TURN });
      for (const [foot, top] of [[left + 0.07, topLeft + 0.07], [right - 0.07, topRight - 0.07]]) kit.bar('beam', [foot, y, front], [top, y + STOREY, front], 0.17);
      kit.box('beam', [topRight - topLeft + 0.12, 0.17, front * 2 + 0.14], [(topLeft + topRight) / 2, y + STOREY - 0.14, 0]);
      const wide = (right - left + topRight - topLeft) / 2;
      const count = Math.max(1, Math.round((wide - 0.3) / 1.12));
      const centre = (left + right + topLeft + topRight) / 4;
      for (let i = 0; i < count; i++) {
        const x = centre + (i - (count - 1) / 2) * (wide / count);
        if (storey || doors.every((at) => Math.abs(at - x) > 0.72)) framed(kit, [x, y + 0.34, front], busy);
      }
    });
    for (const { left, right, at, kind } of roofs) {
      if (at !== storey + 1) continue;
      const y = at * STOREY;
      if (kind === 'flat') terrace(kit, left, right, y);
      else if (kind === 'hip') pointed(kit, left, right, y);
      else gable(kit, left, right, y);
    }
  }
  if (level === STOREYS) extras[letter]?.(kit);
  if (!busy) return;
  for (const x of doors) kit.light('light', 4.4, [x, 1, 2.6], { strength: 0.9, day: 0 });
  kit.light('light', 5.2, [0, 1, 1.6], { strength: 0.8, day: 0 });
}

/** The letter of a place: the first one of its name. @param {string} name */
const letterOf = (name) => (canBuild(name.slice(0, 1)) ? name[0].toUpperCase() : 'O');

/** A letter after its bad day: walls out of line, storeys missing, the rest in a heap. @param {Kit} kit @param {string} letter */
function broken(kit, letter) {
  alphabet[letter].forEach((stroke, index) => {
    const front = FRONT - index * 0.035;
    for (let storey = stroke[4]; storey < stroke[5]; storey++) {
      const [[left, right], [topLeft, topRight]] = [reach(stroke, storey), reach(stroke, storey + 1)];
      const columns = Math.max(1, Math.round((right - left) / 1.7));
      for (let i = 0; i < columns; i++) {
        const wide = (right - left) / columns;
        const at = left + wide * (i + 0.5);
        const lean = (topLeft + topRight - left - right) / 2 / STOREY;
        // What stands higher has moved further.
        const loose = (storey + 1) * 0.035;
        kit.group({ at: [at + kit.random(-1, 1) * loose, storey * STOREY + 0.1, kit.random(-1, 1) * loose], lean: kit.random(-1, 1) * loose * 0.8, turn: kit.random(-1, 1) * loose }, () => {
          if (storey > 1 && kit.chance(0.22)) return kit.bar('beam', [-wide / 2, 0, front], [wide * 0.3, STOREY * 0.8, front - 0.4], 0.17);
          const tall = STOREY * (storey > 2 && kit.chance(0.4) ? 0.55 : 1);
          kit.slab('wall', [[-wide / 2, 0], [wide / 2, 0], [wide / 2 + lean * tall, tall], [-wide / 2 + lean * tall, tall]], front * 2, [0, 0, front], { tilt: -TURN, shade: 0.74 });
          for (const side of [-1, 1]) kit.bar('beam', [side * (wide / 2 - 0.07), 0, front], [side * (wide / 2 - 0.07) + lean * tall, tall, front], 0.17, { shade: 0.8 });
          if (tall === STOREY) kit.box('beam', [0.62, 0.84, 0.08], [lean * 0.75, 0.32, front], { shade: 0.55 });
        });
      }
    }
  });
  kit.box('stone', [6.6, 0.16, 3.4], [0, 0, 0.5], { shade: 0.84 });
  for (let i = 0; i < 26; i++) {
    const size = kit.random(0.2, 0.62);
    kit.box(['stone', 'wall', 'roof', 'beam'][i % 4], [size, size * 0.6, size * 0.8], [kit.random(-3.4, 3.4), kit.random(0.05, 0.26), kit.random(1, 2.5)], { turn: kit.random(0, 3), tilt: kit.random(-0.5, 0.5), shade: 0.84 });
  }
  for (const [x, size] of [[-1.6, 0.44], [1.5, 0.36]]) kit.smoke('smoke', [x, 2.2, 0], { size, height: 5, count: 6, speed: 0.07 });
  for (const [x, z, turn] of [[-2.7, 3.2, 0.25], [0.1, 3.7, 0], [2.8, 3.2, -0.3]]) {
    kit.group({ at: [x, 0, z], turn }, () => {
      for (const side of [-0.72, 0.72]) kit.box('wood', [0.11, 0.95, 0.11], [side, 0, 0]);
      for (let i = 0; i < 6; i++) kit.box(i % 2 ? 'wall' : 'failed', [0.32, 0.3, 0.08], [i * 0.32 - 0.8, 0.58, 0.06]);
      kit.ball('failed', 0.13, [0.72, 1.05, 0], { detail: 1, glow: 1, blink: 0.7 });
    });
  }
  kit.light('failed', 5, [0, 0.8, 2.6], { strength: 0.8, day: 0.04, flicker: 0.2 });
}

/** A crane that is taller than any letter. @param {Kit} kit @param {number} tall */
function crane(kit, tall) {
  kit.box('stone', [1.3, 0.3, 1.3]);
  const w = 0.3;
  for (const [x, z] of [[-w, w], [w, w], [w, -w], [-w, -w]]) kit.bar('helmet', [x, 0.3, z], [x, tall, z], 0.11);
  for (let y = 0.35; y < tall - 0.4; y += 0.68) {
    kit.bar('helmet', [-w, y, w], [w, y + 0.68, w], 0.065, { shade: 0.92 });
    kit.bar('helmet', [w, y, w], [w, y + 0.68, -w], 0.065, { shade: 0.92 });
  }
  kit.moving({ at: [0, tall, 0] }, (arm) => {
    arm.box('helmet', [0.86, 0.74, 0.9], [0, 0, 0], { shade: 0.94 });
    arm.box('glass', [0.64, 0.4, 0.07], [0, 0.22, 0.45], { lit: true });
    for (const [y, drop] of [[0.8, 0], [1.24, 0.3]]) arm.bar('helmet', [0, y, -2], [0, y - drop, 6.6], 0.11);
    for (let z = -1.8; z < 6.2; z += 0.9) arm.bar('helmet', [0, 0.82, z], [0, 1.2 - (z + 2) * 0.035, z + 0.45], 0.065, { shade: 0.9 });
    arm.box('stone', [0.8, 0.9, 0.8], [0, 0.1, -1.9], { shade: 0.75 });
    arm.bar('helmet', [0, 0.7, 0], [0, 2.2, 0], 0.12);
    arm.bar('metal', [0, 2.15, 0], [0, 0.95, 5.4], 0.035);
    arm.bar('metal', [0, 2.15, 0], [0, 1.2, -1.8], 0.035);
    arm.ball('failed', 0.12, [0, 2.3, 0], { detail: 0, glow: 1, blink: 0.5 });
    arm.moving({ at: [0, 0.75, 4.6] }, (rope) => rope.bar('metal', [0, 0, 0], [0, -1, 0], 0.045), (rope, t) => {
      rope.scale.y = 2.3 + Math.sin(t * 0.32) * 1.2;
    });
    arm.moving({ at: [0, 0.75, 4.6] }, (load) => {
      load.box('metal', [0.2, 0.2, 0.2], [0, -0.1, 0]);
      for (const z of [-0.24, 0, 0.24]) load.box('wood', [1.7, 0.15, 0.2], [0, -0.5, z]);
    }, (load, t) => {
      load.position.y = -2.3 - Math.sin(t * 0.32) * 1.2;
      load.rotation.y = Math.sin(t * 0.5) * 0.25;
    });
  }, (arm, t) => {
    arm.rotation.y = -0.95 + Math.sin(t * 0.21) * 0.75;
  });
}

/** Flags and lamps on a line. @param {Kit} kit @param {Point} from @param {Point} to @param {number} count @param {number} sag */
function garland(kit, from, to, count, sag) {
  const spot = (/** @type {number} */ share) => /** @type {Point} */ (from.map((v, i) => v + (to[i] - v) * share - (i === 1 ? Math.sin(share * Math.PI) * sag : 0)));
  const turn = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
  for (let i = 0; i < count; i++) {
    kit.bar('ember', spot(i / count), spot((i + 1) / count), 0.04);
    if (!i) continue;
    if (i % 3 === 0) kit.ball('ready', 0.13, spot(i / count), { detail: 0, glow: 1 });
    else kit.group({ at: spot(i / count), turn, sway: 0.1 }, () => kit.cone(`crew.${(i * 5) % 6}`, [0.23, 0.55], [0, 0, 0], { sides: 4, tilt: Math.PI, glow: 0.25 }));
  }
}

/** @type {Record<string, import('../src/world.js').Part>} */
export const parts = {
  hall(kit, { name, state, level, busy }) {
    stand(kit, () => {
      kit.shade([8, 4], [0.2, 0.05, 0.4], 0.45);
      // A plan shows the whole letter, however little of it is there.
      house(kit, letterOf(name), state === 'planning' ? STOREYS : level, busy);
    });
  },

  site(kit, info) {
    cove.parts.site(kit, info);
    stand(kit, () => {
      const [w, d] = [3.9, 1.6];
      const stakes = /** @type {Point[]} */ ([[-w, 0, d], [w, 0, d], [w, 0, -d], [-w, 0, -d]]);
      stakes.forEach(([x, , z], i) => {
        kit.box('wood', [0.14, 1, 0.14], [x, 0, z]);
        kit.box('planning', [0.2, 0.18, 0.2], [x, 0.95, z], { glow: 0.6 });
        const [nx, , nz] = stakes[(i + 1) % 4];
        kit.bar('ember', [x, 0.75, z], [nx, 0.75, nz], 0.05);
      });
      // A body of light, so the plan can be read from afar.
      for (const [left, right, topLeft, topRight, from, to] of alphabet[letterOf(info.name)]) {
        kit.slab('planning', [[left, 0], [right, 0], [topRight, (to - from) * STOREY], [topLeft, (to - from) * STOREY]], DEEP - 0.1, [0, from * STOREY, FRONT - 0.05], { tilt: -TURN, clear: 0.5, glow: 0.85 });
      }
      kit.light('planning', 6, [0, 1, 1], { strength: 0.8, day: 0.05 });
    });
  },

  works(kit, { level }) {
    stand(kit, () => {
      // Narrow, so the letter can still be read behind it.
      const top = Math.min(level + 0.7, STOREYS + 0.3) * STOREY;
      for (const x of [-3.75, -1.6]) for (const z of [1.3, 1.85]) kit.bar('wood', [x, 0, z], [x, top, z], 0.1, { shade: 0.95 });
      for (let y = STOREY; y < top; y += STOREY) {
        kit.box('wood', [2.5, 0.08, 0.62], [-2.68, y, 1.58], { shade: 1.08 });
        kit.bar('wood', [-3.75, y + 0.6, 1.88], [-1.6, y + 0.6, 1.88], 0.06);
        kit.bar('beam', [-3.75, y - STOREY + 0.1, 1.88], [-1.6, y, 1.88], 0.06);
      }
      kit.group({ at: [4, 0, -0.9] }, () => crane(kit, TALL + 1.9));
      for (let i = 0; i < 8; i++) kit.box('wood', [1.7, 0.15, 0.3], [2.6, Math.floor(i / 4) * 0.16, 2 + (i % 4) * 0.34], { shade: 0.92 + (i % 3) * 0.06 });
    });
  },

  // The lighthouse and the fire keep clear of the letter.
  tower: (kit, info) => void kit.group({ at: [0.95, 0, -0.1], scale: 1.25 }, () => cove.parts.tower(kit, info)),
  signal: (kit, info) => void kit.group({ at: [0.1, 0, 0.75], scale: 1.2 }, () => cove.parts.signal(kit, info)),

  bunting(kit) {
    stand(kit, () => {
      const [left, right] = [-4.1, 4.3];
      for (const x of [left, right]) {
        kit.bar('wood', [x, 0, 4.3], [x, 3.4, 4.3], 0.15);
        kit.ball('ready', 0.22, [x, 3.5, 4.3], { detail: 1, glow: 1 });
        kit.light('ready', 3.4, [x, 2, 4.3], { strength: 0.9, halo: 1.2, day: 0.05 });
      }
      garland(kit, [left, 3.3, 4.3], [right, 3.3, 4.3], 18, 1.1);
      garland(kit, [-2.7, TALL + 0.6, 1], [left, 3.3, 4.3], 11, 0.7);
      garland(kit, [2.7, TALL * 0.6, 1], [right, 3.3, 4.3], 8, 0.4);
      kit.light('ready', 6, [0, 1, 3.4], { strength: 0.8, day: 0.05 });
    });
  },

  flag(kit, { name }) {
    stand(kit, () => {
      // On the last of its highest roofs.
      const { right, kind } = roofsOf(alphabet[letterOf(name)]).at(-1) ?? { right: 1, kind: 'hip' };
      const [x, y] = [kind === 'hip' ? right - 0.88 : right - 0.7, TALL + (kind === 'hip' ? 1.5 : 1)];
      kit.bar('wood', [x, y - 0.6, 0], [x, y + 3.3, 0], 0.15);
      kit.ball('ember', 0.2, [x, y + 3.4, 0], { detail: 0, glow: 0.5 });
      kit.flag('done', [2.5, 1.5], [x, y + 1.7, 0]);
      kit.light('done', 4.5, [0, 2, 2.6], { strength: 0.6, day: 0 });
      for (let i = 0; i < 14; i++) kit.ball(`flower.${i % 3}`, 0.15, [Math.cos(i * 0.9) * (2.6 + (i % 3) * 0.4), 0.12, 2.2 + Math.abs(Math.sin(i * 0.9)) * 1.4], { detail: 0 });
    });
  },

  ruin: (kit, { name }) => stand(kit, () => broken(kit, letterOf(name))),
};
