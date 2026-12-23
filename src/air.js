import {
  AddEquation, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor,
  OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { evenly } from './kit.js';
import { helpers } from './materials.js';
import { randomFrom } from './random.js';

/**
 * @typedef {object} Drift one kind of thing in the air
 * @property {string} color a palette colour, or a list of them
 * @property {[number, number, number]} wind how far it goes in a second
 * @property {number} sway how far it strays from its way
 * @property {[number, number]} size
 * @property {'leaf' | 'soft' | 'streak' | 'ring'} looks
 * @property {number} tall how high it starts
 * @property {number} many how many there are over one plot
 * @property {number} glow 1 adds light, 0 covers what is behind it
 * @property {number} strength
 * @property {number} [blinks] turns on and off this many times a second
 */

/** @type {Record<string, Drift>} */
const drifts = {
  petals: { color: 'flower', wind: [0.9, -0.42, 0.35], sway: 0.9, size: [0.27, 0.17], looks: 'leaf', tall: 11, many: 2, glow: 0, strength: 0.95 },
  fireflies: { color: 'light', wind: [0.05, 0, 0.04], sway: 1.5, size: [0.42, 0.42], looks: 'soft', tall: 3.4, many: 2.6, glow: 1, strength: 1, blinks: 0.16 },
  snow: { color: 'foam', wind: [0.35, -1.05, 0.2], sway: 0.7, size: [0.17, 0.17], looks: 'soft', tall: 14, many: 7, glow: 0, strength: 1.5 },
  rain: { color: 'foam', wind: [1.2, -15, 0.4], sway: 0, size: [0.035, 1.1], looks: 'streak', tall: 16, many: 8, glow: 0, strength: 0.4 },
  dust: { color: 'path', wind: [1.5, 0.05, -0.9], sway: 0.5, size: [0.1, 0.1], looks: 'soft', tall: 6, many: 4, glow: 0, strength: 1 },
  bubbles: { color: 'foam', wind: [0.1, 0.7, 0.05], sway: 0.45, size: [0.26, 0.26], looks: 'ring', tall: 11, many: 1.6, glow: 0, strength: 0.7 },
  sparks: { color: 'accent', wind: [0.08, 0.55, 0], sway: 0.35, size: [0.2, 0.2], looks: 'soft', tall: 8, many: 2.4, glow: 1, strength: 1.2, blinks: 0.3 },
};
/** What can drift through the air. */
export const AIR = ['none', ...Object.keys(drifts)];

/** The ground that one plot takes, and more specks than a calm picture needs. */
const PLOT = 110;
const MOST = 1400;

/** How each kind covers its square. `spot` runs from -1 to 1. */
const looks = {
  leaf: 'a = 1. - smoothstep(.75, 1., length(spot * vec2(1., 1.1 + .5 * abs(spot.x))));',
  soft: 'a = pow(max(1. - length(spot), 0.), 1.7) * 1.6;',
  streak: 'a = (1. - abs(spot.x)) * smoothstep(-1., .7, spot.y) * smoothstep(1., .9, spot.y);',
  ring: 'float r = length(spot); a = smoothstep(.62, .82, r) * smoothstep(1., .88, r) + .8 * smoothstep(.24, .08, distance(spot, vec2(-.34, .36)));',
};

const vertexShader = /* glsl */ `
${helpers}
attribute vec4 seed;
uniform vec3 uBox;
uniform vec3 uWind;
uniform vec2 uSize;
uniform vec2 uMiddle;
uniform float uSway;
uniform float uBlink;
uniform float uPixel;
uniform float uFirst;
uniform float uCount;
varying vec2 vSpot;
varying vec3 vColor;
varying float vStrength;
void main() {
  // Specks fill a box around the middle of the picture. Whoever leaves it comes back in on the other side.
  vec3 p = seed.xyz * uBox + uWind * uTime;
  p.xz = mod(p.xz - uMiddle + uBox.xz * .5, uBox.xz) + uMiddle - uBox.xz * .5;
  p.y = mod(p.y, uBox.y);
  float up = p.y / uBox.y;
  float t = uTime * SPIN;
  float phase = seed.w * 40.;
  p.x += sin(t * 130. + phase) * uSway + sin(t * 51. + phase * 1.7) * uSway * .6;
  p.z += cos(t * 97. + phase * 2.3) * uSway;

  vSpot = position.xy * 2.;
  // Whoever looks from straight above sees rain end on, as dots.
  vec2 size = vec2(uSize.x, mix(uSize.y, uSize.x, uAbove));
  vec2 corner = position.xy * max(size * (.7 + seed.w * .6), vec2(uPixel * 1.6));
  #ifdef TUMBLES
    float roll = t * 420. * (.6 + seed.w) + phase;
    corner.y *= .35 + .65 * abs(sin(roll));
    corner = mat2(cos(roll * .5), sin(roll * .5), -sin(roll * .5), cos(roll * .5)) * corner;
  #endif
  vec4 view = viewMatrix * vec4(p, 1.);
  view.xy += corner;
  vStrength = smoothstep(0., .08, up) * smoothstep(1., .85, up);
  if (uBlink > 0.) vStrength *= pow(.5 + .5 * sin(uTime * uBlink + phase), 3.);
  vColor = townColor(uFirst + mod(floor(seed.w * 97.), uCount), LOOK);
  gl_Position = projectionMatrix * view;
}`;

const fragmentShader = (/** @type {Drift} */ drift) => /* glsl */ `
uniform float uStrength;
varying vec2 vSpot;
varying vec3 vColor;
varying float vStrength;
void main() {
  vec2 spot = vSpot;
  float a;
  ${looks[drift.looks]}
  a = min(a * vStrength * uStrength, 1.);
  if (a < .004) discard;
  gl_FragColor = vec4(vColor, 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * ${(1 - drift.glow).toFixed(1)});
}`;

/** Petals, fireflies, snow: what drifts over the town, by day and by night. */
export class Air {
  /** @type {{ mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>, drift: Drift, share: (night: number) => number }[]} */ #layers = [];

  /** @param {{ day: string, night: string }} air @param {import('./materials.js').Materials} materials @param {import('./palette.js').Palette} palette */
  constructor({ day, night }, materials, palette) {
    this.middle = new Vector2();
    this.pixel = { value: 0.02 };
    /** @type {{ kind: string, share: (night: number) => number }[]} */
    const layers = day === night ? [{ kind: day, share: () => 1 }] : [{ kind: day, share: (dark) => 1 - dark }, { kind: night, share: (dark) => dark }];
    for (const { kind, share } of layers) {
      const drift = drifts[kind];
      if (!drift) continue;
      const { first, count } = palette.list(drift.color);
      const material = new ShaderMaterial({
        vertexShader, fragmentShader: fragmentShader(drift),
        defines: { LOOK: drift.glow ? 'SHINING' : 'NOW', ...(drift.looks === 'leaf' ? { TUMBLES: '' } : {}) },
        transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          ...materials.shared,
          uBox: { value: new Vector3() }, uWind: { value: new Vector3() }, uMiddle: { value: this.middle }, uPixel: this.pixel,
          uSize: { value: new Vector2(...drift.size) }, uSway: { value: drift.sway },
          uBlink: { value: drift.blinks ? evenly(drift.blinks * Math.PI * 2, Math.PI * 2) : 0 },
          uFirst: { value: first }, uCount: { value: count }, uStrength: { value: 0 },
        },
      });
      const mesh = new Mesh(specks(), material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      this.#layers.push({ mesh, drift, share });
    }
    this.meshes = this.#layers.map(({ mesh }) => mesh);
  }

  /** Fills the air as far as the town reaches. @param {number} reach */
  setReach(reach) {
    const wide = (reach + 16) * 2;
    for (const { mesh, drift } of this.#layers) {
      const { uBox, uWind } = mesh.material.uniforms;
      uBox.value.set(wide, drift.tall, wide);
      const [x, y, z] = drift.wind;
      uWind.value.set(evenly(x, wide), evenly(y, drift.tall), evenly(z, wide));
      mesh.geometry.instanceCount = Math.min(MOST, Math.round(((wide * wide) / PLOT) * drift.many));
    }
  }

  /** @param {number} night */
  setNight(night) {
    for (const { mesh, drift, share } of this.#layers) {
      mesh.material.uniforms.uStrength.value = drift.strength * share(night);
      mesh.visible = share(night) > 0;
    }
  }

  dispose() {
    for (const { mesh } of this.#layers) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}

function specks() {
  const random = randomFrom('air');
  const square = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(square.index);
  geometry.setAttribute('position', square.attributes.position);
  geometry.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: MOST * 4 }, random), 4));
  return geometry;
}
