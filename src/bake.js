import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import { SURFACES } from './kit.js';

/** @typedef {import('./kit.js').Piece} Piece */
/** @typedef {import('./kit.js').Lamp} Lamp */

/**
 * @typedef {object} Life when a piece comes and goes, in seconds on its plot's own clock
 * @property {number} enters
 * @property {number} leaves
 */

export const ALWAYS = Object.freeze({ enters: -1e3, leaves: 1e6 });

/**
 * Merges pieces into one geometry, so a whole plot is a single draw call.
 * @param {Piece[]} pieces
 * @param {Map<Piece, Life>} [lives] only for a plot that is changing
 * @param {number} [reach] how far from its middle the geometry can be seen
 */
export function bake(pieces, lives, reach = 14) {
  const count = pieces.reduce((sum, piece) => sum + piece.shape.position.length / 3, 0);
  const position = new Float32Array(count * 3);
  const normal = new Int8Array(count * 4);
  const paint = new Uint8Array(count * 4);
  const kind = new Uint8Array(count * 4);
  const rim = new Uint8Array(count * 4);
  const pivot = new Float32Array(count * 3);
  const motion = new Float32Array(count * 4);
  const life = lives && new Float32Array(count * 2);

  let at = 0;
  for (const piece of pieces) {
    const { shape, matrix: m } = piece;
    const corners = shape.position.length / 3;
    // Normals turn with the inverse of the matrix. Its columns are enough, up to a scale.
    const n = cofactors(m);
    const flipped = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0;
    const hasFace = piece.surface === SURFACES.halo || piece.surface === SURFACES.shade;
    const when = lives?.get(piece) ?? ALWAYS;
    const paints = [piece.color, piece.shine, piece.alpha * 255, Math.min(255, piece.shade * 100)];
    const kinds = [piece.glows, piece.move, piece.surface, piece.worn ? 1 : 0];
    const glow = Math.min(255, piece.glow * 85);

    for (let c = 0; c < corners; c++) {
      // A mirrored piece would show its inside, so its triangles are wound the other way.
      const from = (flipped && c % 3 ? c - (c % 3) + 3 - (c % 3) : c) * 3;
      const to = at + c;
      const x = shape.position[from], y = shape.position[from + 1], z = shape.position[from + 2];
      position[to * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
      position[to * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      position[to * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];

      const i = shape.normal[from], j = shape.normal[from + 1], k = shape.normal[from + 2];
      const nx = n[0] * i + n[3] * j + n[6] * k;
      const ny = n[1] * i + n[4] * j + n[7] * k;
      const nz = n[2] * i + n[5] * j + n[8] * k;
      const scale = (flipped ? -127 : 127) / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      normal[to * 4] = nx * scale;
      normal[to * 4 + 1] = ny * scale;
      normal[to * 4 + 2] = nz * scale;

      for (let axis = 0; axis < 3; axis++) {
        rim[to * 4 + axis] = hasFace ? shape.position[from + axis] * 255 : shape.rim[from + axis];
        pivot[to * 3 + axis] = piece.pivot[axis];
      }
      rim[to * 4 + 3] = glow;
      for (let part = 0; part < 4; part++) {
        paint[to * 4 + part] = paints[part];
        kind[to * 4 + part] = kinds[part];
        motion[to * 4 + part] = piece.motion[part];
      }
      if (life) {
        life[to * 2] = when.enters;
        life[to * 2 + 1] = when.leaves;
      }
    }
    at += corners;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
  geometry.setAttribute('paint', new BufferAttribute(paint, 4));
  geometry.setAttribute('kind', new BufferAttribute(kind, 4));
  geometry.setAttribute('rim', new BufferAttribute(rim, 4, true));
  geometry.setAttribute('pivot', new BufferAttribute(pivot, 3));
  geometry.setAttribute('motion', new BufferAttribute(motion, 4));
  if (life) geometry.setAttribute('life', new BufferAttribute(life, 2));
  geometry.boundingSphere = new Sphere(new Vector3(0, 2, 0), reach);
  return geometry;
}

/**
 * Lays lamps flat, one square each, for the map of light that falls on the town.
 * @param {Lamp[]} lamps
 * @param {Map<Lamp, Life>} [lives]
 */
export function bakeLamps(lamps, lives) {
  const count = lamps.length * 6;
  const position = new Float32Array(count * 3);
  const spot = new Float32Array(count * 3);
  const power = new Float32Array(count * 4);
  const life = new Float32Array(count * 2);
  lamps.forEach((lamp, l) => {
    const m = lamp.matrix;
    const when = lives?.get(lamp) ?? ALWAYS;
    [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]].forEach(([u, v], c) => {
      const to = l * 6 + c;
      const x = lamp.ray ? u - 0.5 : u * 2 - 1;
      const z = lamp.ray ? v : v * 2 - 1;
      position.set([m[0] * x + m[8] * z + m[12], m[1] * x + m[9] * z + m[13], m[2] * x + m[10] * z + m[14]], to * 3);
      spot.set([u * 2 - 1, lamp.ray ? v : v * 2 - 1, lamp.ray ? 1 : 0], to * 3);
      power.set([lamp.color, lamp.strength, lamp.day, lamp.flicker], to * 4);
      life.set([when.enters, when.leaves], to * 2);
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('spot', new BufferAttribute(spot, 3));
  geometry.setAttribute('power', new BufferAttribute(power, 4));
  geometry.setAttribute('life', new BufferAttribute(life, 2));
  geometry.boundingSphere = new Sphere(new Vector3(), 30);
  return geometry;
}

/** The part of a matrix that turns normals. @param {number[]} m */
const cofactors = (m) => [
  m[5] * m[10] - m[6] * m[9],
  m[6] * m[8] - m[4] * m[10],
  m[4] * m[9] - m[5] * m[8],
  m[2] * m[9] - m[1] * m[10],
  m[0] * m[10] - m[2] * m[8],
  m[1] * m[8] - m[0] * m[9],
  m[1] * m[6] - m[2] * m[5],
  m[2] * m[4] - m[0] * m[6],
  m[0] * m[5] - m[1] * m[4],
];
