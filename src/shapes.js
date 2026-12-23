/**
 * The shapes the kit is made of, as plain triangles.
 *
 * Every shape is a list of flat faces. A face keeps its real outline, so an edge that only exists
 * because a face was cut into triangles is never drawn as a line. Shapes stand on y = 0 and are one
 * unit wide unless they take a size.
 */

import { hash } from './random.js';

/** @typedef {import('./maths.js').Point} Point */
/** @typedef {import('./maths.js').Flat} Flat */
/**
 * @typedef {object} Shape
 * @property {string} key names the shape, so equal shapes can be recognised
 * @property {Float32Array} position three numbers a corner, three corners a triangle
 * @property {Float32Array} normal
 * @property {Uint8Array} rim 0 or 255 per corner: which edges of its triangle are real
 */

const TAU = Math.PI * 2;

/** @type {Map<string, Shape>} */
const made = new Map();
const KEEP = 600;

/**
 * Makes a shape once and hands out the same one from then on.
 * @param {string} key @param {() => Shape} make
 */
function once(key, make) {
  let shape = made.get(key);
  if (!shape) {
    // A town that runs for weeks keeps asking for new sizes. Forgetting them all now and then is
    // cheap, because pieces are compared by key.
    if (made.size > KEEP) made.clear();
    shape = make();
    shape.key = key;
    made.set(key, shape);
  }
  return shape;
}

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v) => {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};

/** Which way a face looks. Adding up all its sides also works when some corners coincide. @param {Point[]} face */
const facing = (face) => {
  const sum = [0, 0, 0];
  face.forEach((corner, i) => cross(corner, face[(i + 1) % face.length]).forEach((v, axis) => (sum[axis] += v)));
  return unit(sum);
};

/**
 * Turns faces into triangles. Corners run anticlockwise seen from outside.
 * @param {Point[][]} faces
 * @param {(point: Point) => number[]} [normalAt] gives a smooth surface its own normals
 * @returns {Shape}
 */
function solid(faces, normalAt) {
  const count = faces.reduce((sum, face) => sum + (face.length - 2) * 3, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const rim = new Uint8Array(count * 3);
  let at = 0;
  for (const face of faces) {
    const flat = facing(face);
    for (let i = 1; i < face.length - 1; i++) {
      const corners = [face[0], face[i], face[i + 1]];
      // Corner k faces the edge between the other two. Hide the edge when it is only a cut.
      const real = normalAt ? [0, 0, 0] : [1, i === face.length - 2 ? 1 : 0, i === 1 ? 1 : 0];
      for (let k = 0; k < 3; k++) {
        const n = normalAt ? unit(normalAt(corners[k])) : flat;
        for (let axis = 0; axis < 3; axis++) {
          position[at + axis] = corners[k][axis];
          normal[at + axis] = n[axis];
          rim[at + axis] = axis === k || !real[axis] ? 255 : 0;
        }
        at += 3;
      }
    }
  }
  return { key: '', position, normal, rim };
}

/** A ring of points around the y axis. @param {number} sides @returns {Point[]} */
const circle = (sides, radius, y, offset = 0) =>
  Array.from({ length: sides }, (_, i) => {
    const angle = ((i + offset) / sides) * TAU;
    return [Math.cos(angle) * radius, y, -Math.sin(angle) * radius];
  });

/**
 * Joins rings of points from bottom to top, closing the ends that are not a point.
 * @param {Point[][]} rings
 * @param {(point: Point) => number[]} [normalAt]
 */
function skin(rings, normalAt) {
  /** @type {Point[][]} */
  const faces = [];
  const sides = rings[0].length;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const face = [rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]];
      const corners = face.filter((p, k) => {
        const next = face[(k + 1) % 4];
        return Math.hypot(p[0] - next[0], p[1] - next[1], p[2] - next[2]) > 1e-6;
      });
      if (corners.length > 2) faces.push(corners);
    }
  }
  const [first, last] = [rings[0], rings[rings.length - 1]];
  const isPoint = (/** @type {Point[]} */ ring) => Math.hypot(ring[0][0] - ring[1][0], ring[0][2] - ring[1][2]) < 1e-6;
  if (!isPoint(first)) faces.push([...first].reverse());
  if (!isPoint(last)) faces.push(last);
  return solid(faces, normalAt);
}

export const box = () =>
  once('box', () => {
    const [a, b] = [-0.5, 0.5];
    return solid([
      [[a, 0, b], [b, 0, b], [b, 1, b], [a, 1, b]],
      [[b, 0, a], [a, 0, a], [a, 1, a], [b, 1, a]],
      [[b, 0, b], [b, 0, a], [b, 1, a], [b, 1, b]],
      [[a, 0, a], [a, 0, b], [a, 1, b], [a, 1, a]],
      [[a, 1, b], [b, 1, b], [b, 1, a], [a, 1, a]],
      [[a, 0, a], [b, 0, a], [b, 0, b], [a, 0, b]],
    ]);
  });

/**
 * A box whose edges are cut at an angle, in its real size so the cut stays even.
 * @param {number} w @param {number} h @param {number} d @param {number} cut
 */
export const softBox = (w, h, d, cut) =>
  once(`soft:${w},${h},${d},${cut}`, () => {
    const c = Math.min(cut, w / 2, h / 2, d / 2);
    const [x, z] = [w / 2, d / 2];
    /** @type {Flat[]} */
    const outline = [
      [x - c, z], [x, z - c], [x, -z + c], [x - c, -z],
      [-x + c, -z], [-x, -z + c], [-x, z - c], [-x + c, z],
    ];
    const ring = (grow, y) =>
      outline.map(([px, pz]) => /** @type {Point} */ ([
        px - Math.sign(px) * Math.min(grow, Math.abs(px)), y, pz - Math.sign(pz) * Math.min(grow, Math.abs(pz)),
      ]));
    return skin([ring(c, 0), ring(0, c), ring(0, h - c), ring(c, h)]);
  });

/** @param {number} sides @param {number} top width of the top as a share of the bottom */
export const post = (sides, top) =>
  once(`post:${sides},${top}`, () =>
    skin([circle(sides, 0.5, 0, 0.5), circle(sides, 0.5 * top, 1, 0.5)]),
  );

/** @param {number} sides */
export const cone = (sides) =>
  once(`cone:${sides}`, () => skin([circle(sides, 0.5, 0, 0.5), circle(sides, 0, 1, 0.5)]));

/** Half a ball standing on its flat side. @param {number} sides @param {number} rows @param {boolean} smooth */
export const dome = (sides, rows, smooth) =>
  once(`dome:${sides},${rows},${smooth}`, () => {
    const rings = Array.from({ length: rows + 1 }, (_, i) => {
      const angle = (i / rows) * (Math.PI / 2);
      return circle(sides, Math.cos(angle) * 0.5, Math.sin(angle), 0.5);
    });
    return skin(rings, smooth ? ([x, y, z]) => [x * 4, y, z * 4] : undefined);
  });

/**
 * A ball centred on the origin. More detail means more and smaller faces.
 * @param {number} detail @param {boolean} smooth
 */
export const ball = (detail, smooth) =>
  once(`ball:${detail},${smooth}`, () => {
    const t = (1 + Math.sqrt(5)) / 2;
    const corners = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t],
      [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ].map(unit);
    let faces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4],
      [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8],
      [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ].map((face) => face.map((i) => corners[i]));
    for (let i = 0; i < detail; i++) {
      faces = faces.flatMap(([a, b, c]) => {
        const middle = (p, q) => unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]]);
        const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
        return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]];
      });
    }
    const half = faces.map((face) => face.map((p) => /** @type {Point} */ (p.map((v) => v / 2))));
    return solid(half, smooth ? (p) => p : undefined);
  });

/** A roof with two slopes. The ridge runs along x. */
export const gable = () =>
  once('gable', () => {
    const [a, b] = [-0.5, 0.5];
    return solid([
      [[a, 0, b], [b, 0, b], [b, 1, 0], [a, 1, 0]],
      [[b, 0, a], [a, 0, a], [a, 1, 0], [b, 1, 0]],
      [[b, 0, b], [b, 0, a], [b, 1, 0]],
      [[a, 0, a], [a, 0, b], [a, 1, 0]],
      [[a, 0, a], [b, 0, a], [b, 0, b], [a, 0, b]],
    ]);
  });

/** A roof with four slopes. `ridge` is how much of its length the ridge keeps. @param {number} ridge */
export const hip = (ridge) =>
  once(`hip:${ridge}`, () => {
    const [a, b, r] = [-0.5, 0.5, ridge / 2];
    const slopes = ridge
      ? [
          [[a, 0, b], [b, 0, b], [r, 1, 0], [-r, 1, 0]],
          [[b, 0, a], [a, 0, a], [-r, 1, 0], [r, 1, 0]],
        ]
      : [[[a, 0, b], [b, 0, b], [0, 1, 0]], [[b, 0, a], [a, 0, a], [0, 1, 0]]];
    return solid(/** @type {Point[][]} */ ([
      ...slopes,
      [[b, 0, b], [b, 0, a], [r, 1, 0]],
      [[a, 0, a], [a, 0, b], [-r, 1, 0]],
      [[a, 0, a], [b, 0, a], [b, 0, b], [a, 0, b]],
    ]));
  });

/** A ramp that climbs towards -z. */
export const wedge = () =>
  once('wedge', () => {
    const [a, b] = [-0.5, 0.5];
    return solid([
      [[a, 0, b], [b, 0, b], [b, 1, a], [a, 1, a]],
      [[b, 0, a], [a, 0, a], [a, 1, a], [b, 1, a]],
      [[b, 0, b], [b, 0, a], [b, 1, a]],
      [[a, 0, a], [a, 0, b], [a, 1, a]],
      [[a, 0, a], [b, 0, a], [b, 0, b], [a, 0, b]],
    ]);
  });

/** A ring lying flat, centred on the origin. @param {number} sides @param {number} thick share of the radius */
export const ring = (sides, thick) =>
  once(`ring:${sides},${thick}`, () => {
    const [outer, t] = [0.5, thick / 2];
    const tube = 6;
    /** @type {Point[][]} */
    const faces = [];
    const at = (i, j) => {
      const [u, v] = [(i / sides) * TAU, (j / tube) * TAU];
      const r = outer + Math.cos(v) * t * 0.5;
      return /** @type {Point} */ ([Math.cos(u) * r, Math.sin(v) * t * 0.5, -Math.sin(u) * r]);
    };
    for (let i = 0; i < sides; i++)
      for (let j = 0; j < tube; j++)
        faces.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
    return solid(faces);
  });

/** A single upright sheet, one wide and one tall, seen from both sides. @param {number} cuts */
export const sheet = (cuts) =>
  once(`sheet:${cuts}`, () => {
    /** @type {Point[][]} */
    const faces = [];
    for (let i = 0; i < cuts; i++) {
      const [a, b] = [i / cuts, (i + 1) / cuts];
      faces.push([[a, 0, 0], [b, 0, 0], [b, 1, 0], [a, 1, 0]]);
      faces.push([[b, 0, 0], [a, 0, 0], [a, 1, 0], [b, 1, 0]]);
    }
    return solid(faces);
  });

/** Moves every side of an outline outwards by `by`, or inwards when it is negative. @param {Flat[]} outline @param {number} by */
export function grow(outline, by) {
  return outline.map((point, i) => {
    const before = outline[(i + outline.length - 1) % outline.length];
    const after = outline[(i + 1) % outline.length];
    const side = (a, b) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
    };
    const [n, m] = [side(before, point), side(point, after)];
    const scale = by / (1 + n[0] * m[0] + n[1] * m[1]);
    return /** @type {Flat} */ ([point[0] + (n[0] + m[0]) * scale, point[1] + (n[1] + m[1]) * scale]);
  });
}

/** Twice the area of an outline, below zero when it runs the way `skin` expects. @param {Flat[]} outline */
const area = (outline) =>
  outline.reduce((sum, [x, z], i) => {
    const [nx, nz] = outline[(i + 1) % outline.length];
    return sum + x * nz - nx * z;
  }, 0);

/**
 * Any flat outline given a height, with its top edge cut by `cut`. Outlines should be convex.
 * @param {Flat[]} outline @param {number} height @param {number} cut
 */
export const slab = (outline, height, cut) =>
  once(`slab:${height},${cut},${outline.map((p) => p.map((v) => v.toFixed(3))).join(';')}`, () => {
    const right = area(outline) < 0 ? outline : [...outline].reverse();
    const at = (points, y) => points.map(([x, z]) => /** @type {Point} */ ([x, y, z]));
    const rings = [at(right, 0)];
    if (cut) rings.push(at(right, height - cut), at(grow(right, -cut), height));
    else rings.push(at(right, height));
    return skin(rings);
  });

/**
 * An outline spun around the y axis: a list of [radius, height] from bottom to top.
 * @param {Flat[]} profile @param {number} sides
 */
export const spun = (profile, sides) =>
  once(`spun:${sides},${profile.map((p) => p.join(',')).join(';')}`, () =>
    skin(profile.map(([radius, y]) => circle(sides, radius, y, 0.5))),
  );

/**
 * Reads a three.js geometry as a shape.
 * @param {import('three').BufferGeometry} geometry
 */
export function fromGeometry(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!flat.attributes.normal) flat.computeVertexNormals();
  const count = flat.attributes.position.count;
  const read = (attribute) => {
    const values = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      values[i * 3] = attribute.getX(i);
      values[i * 3 + 1] = attribute.getY(i);
      values[i * 3 + 2] = attribute.getZ(i);
    }
    return values;
  };
  const position = read(flat.attributes.position);
  return {
    key: `mesh:${hash(position.join())}`,
    position,
    normal: read(flat.attributes.normal),
    rim: new Uint8Array(count * 3).fill(255),
  };
}
