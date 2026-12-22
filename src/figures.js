import { Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { bake } from './bake.js';

/**
 * @typedef {object} Figure one copy of a drawing. Change it freely; it is drawn where it is.
 * @property {string} kind @property {number} color the palette number its `crew` colour turns into
 * @property {number} x @property {number} y @property {number} z
 * @property {number} turn @property {number} tilt @property {number} size
 */

const matrix = new Matrix4();
const place = new Vector3();
const scale = new Vector3();
const spin = new Quaternion();
const angles = new Euler(0, 0, 0, 'YXZ');

/** Many copies of a few drawings, such as people and confetti. Each kind is a single draw call. */
export class Figures {
  /** @type {Map<string, { mesh: InstancedMesh, figures: Set<Figure> }>} */ #kinds = new Map();

  /** @param {import('./stage.js').Stage} stage */
  constructor(stage) {
    this.stage = stage;
  }

  /** Teaches it a kind. @param {string} kind @param {import('./kit.js').Drawing} drawing @param {boolean} [shadow] */
  learn(kind, drawing, shadow = true) {
    const geometry = bake(drawing.pieces.filter((piece) => piece.layer === 'solid'));
    this.#kinds.set(kind, { mesh: this.#mesh(geometry, 32, shadow), figures: new Set() });
  }

  /** @param {string} kind @param {Partial<Figure>} [figure] @returns {Figure} */
  add(kind, figure = {}) {
    const made = { kind, color: 0, x: 0, y: 0, z: 0, turn: 0, tilt: 0, size: 1, ...figure };
    this.#kinds.get(kind)?.figures.add(made);
    return made;
  }

  /** @param {Figure} figure */
  remove(figure) {
    this.#kinds.get(figure.kind)?.figures.delete(figure);
  }

  /** Puts every copy where its figure is now. */
  update() {
    for (const entry of this.#kinds.values()) {
      if (entry.figures.size > entry.mesh.instanceMatrix.count) {
        const { geometry, castShadow } = entry.mesh;
        entry.mesh.removeFromParent();
        entry.mesh.dispose();
        entry.mesh = this.#mesh(geometry, entry.figures.size * 2, castShadow);
      }
      const { mesh, figures } = entry;
      const wearer = mesh.geometry.attributes.wearer;
      let i = 0;
      for (const { x, y, z, turn, tilt, size, color } of figures) {
        spin.setFromEuler(angles.set(tilt, turn, 0));
        mesh.setMatrixAt(i, matrix.compose(place.set(x, y, z), spin, scale.setScalar(Math.max(size, 0.001))));
        wearer.setX(i++, color);
      }
      mesh.count = i;
      mesh.visible = i > 0;
      mesh.instanceMatrix.needsUpdate = wearer.needsUpdate = true;
    }
  }

  /** @param {import('three').BufferGeometry} geometry @param {number} room @param {boolean} shadow */
  #mesh(geometry, room, shadow) {
    const { solid, depth } = this.stage.materials.settled;
    geometry.setAttribute('wearer', new InstancedBufferAttribute(new Float32Array(room), 1));
    const mesh = new InstancedMesh(geometry, solid, room);
    mesh.customDepthMaterial = depth;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.stage.scene.add(mesh);
    return mesh;
  }

  dispose() {
    for (const { mesh } of this.#kinds.values()) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#kinds.clear();
  }
}
