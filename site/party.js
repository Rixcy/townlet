/**
 * Fireworks by night and confetti by day, large enough for letters. Everything that flies knows when
 * it left and how fast, so once it is in the air the graphics card does the rest.
 */

import {
  AddEquation, Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial,
} from 'three';
import { LAMPS } from '../src/stage.js';

/** More than this at once is never seen. The oldest make way. */
const MANY = 3000;
const FLASHES = 32;
const CHEERFUL = ['#ffcf4a', '#ff5c97', '#57dcff', '#86f27a', '#a886ff', '#ff8436'].map((color) => new Color(color));
const [PALE, GOLD] = ['#fff1c9', '#ffb52e'].map((color) => new Color(color));
/** What something in the air is: a spark with a tail, a glow, or a piece of paper. */
const [SPARK, GLOW, PAPER] = [0, 1, 2];

const between = (/** @type {number} */ a, /** @type {number} */ b) => a + Math.random() * (b - a);
const pick = () => CHEERFUL[Math.floor(Math.random() * CHEERFUL.length)];

const flight = /* glsl */ `
attribute vec4 origin;
attribute vec4 speed;
attribute vec4 tint;
attribute vec4 way;
uniform float uNow;
uniform float uPixel;
varying vec2 vSpot;
varying vec3 vTint;
varying float vStrength;
flat varying int vKind;
/** Where it is after a while. The air holds it back, and it falls. */
vec3 spotAt(float t) {
  float held = (1. - exp(-way.y * t)) / way.y;
  return origin.xyz + speed.xyz * held - vec3(0., way.x * (t - held) / way.y, 0.);
}
void main() {
  float age = uNow - origin.w;
  float share = age / speed.w;
  vKind = int(way.w + .5);
  vSpot = position.xy * 2.;
  vTint = tint.rgb;
  gl_Position = vec4(2., 2., 2., 1.);
  if (share <= 0. || share >= 1.) return;
  vec3 p = spotAt(age);
  // From far away nothing gets too small to see.
  float size = max(tint.w, uPixel * (vKind == ${PAPER} ? 2.6 : 1.7));
  vec2 corner = position.xy * size * 2.;
  if (vKind == ${SPARK}) {
    vec4 head = viewMatrix * vec4(p, 1.);
    vec2 along = head.xy - (viewMatrix * vec4(spotAt(max(age - way.z, 0.)), 1.)).xy;
    float far = length(along);
    along = far > .001 ? along / far : vec2(0., 1.);
    corner = along * (position.y * (far + size * 2.) - far * .5) + vec2(-along.y, along.x) * corner.x;
    vStrength = (1. - smoothstep(.45, 1., share)) * (.72 + .28 * sin(age * 38. + speed.x * 9.));
  } else if (vKind == ${GLOW}) {
    vStrength = (1. - share) * (1. - share);
  } else {
    // Paper turns over and over, and stays where it lands.
    p.y = max(p.y, .06);
    float roll = min(age, 2.6) * way.z + speed.z * 7.;
    float facing = cos(roll);
    corner.y *= .25 + .75 * abs(facing);
    float spin = roll * .37;
    corner = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * corner;
    vTint *= .74 + .4 * abs(facing);
    vStrength = 1. - smoothstep(.86, 1., share);
  }
  vec4 view = viewMatrix * vec4(p, 1.);
  view.xy += corner;
  gl_Position = projectionMatrix * view;
}`;

const looks = /* glsl */ `
varying vec2 vSpot;
varying vec3 vTint;
varying float vStrength;
flat varying int vKind;
void main() {
  float a = vStrength;
  vec3 color = vTint;
  if (vKind == ${SPARK}) {
    float across = max(1. - abs(vSpot.x), 0.), up = vSpot.y * .5 + .5;
    a *= pow(across, 1.5) * smoothstep(0., .85, up) * smoothstep(1., .9, up) * 1.35;
    color = mix(color, vec3(1.), pow(across, 7.) * up * .45);
  } else if (vKind == ${GLOW}) a *= pow(max(1. - length(vSpot), 0.), 2.);
  if (a < .004) discard;
  gl_FragColor = vec4(color, 1.);
  #include <colorspace_fragment>
  a = min(a, 1.);
  // Paper covers what is behind it. Light adds up.
  gl_FragColor = vec4(gl_FragColor.rgb * a, vKind == ${PAPER} ? a : 0.);
}`;

/** What a burst does to the town under it: it is painted into the map of light. */
const flash = {
  vertexShader: /* glsl */ `
    attribute vec4 origin;
    attribute vec4 tint;
    uniform float uNow;
    varying vec2 vSpot;
    varying vec3 vTint;
    void main() {
      float share = (uNow - origin.w) / .85;
      vSpot = position.xy * 2.;
      vTint = tint.rgb * (share > 0. && share < 1. ? pow(1. - share, 1.6) : 0.);
      gl_Position = projectionMatrix * viewMatrix * vec4(origin.xyz + vec3(position.x, 0., position.y) * tint.w * 2., 1.);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vSpot;
    varying vec3 vTint;
    void main() {
      gl_FragColor = vec4(vTint * pow(max(1. - length(vSpot), 0.), 1.3), 1.);
    }`,
};

export class Party {
  #next = 0;
  #nextFlash = 0;
  #now = { value: 0 };

  /** @param {import('../src/stage.js').Stage} stage */
  constructor(stage) {
    const light = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, transparent: true, depthWrite: false, side: DoubleSide };
    this.air = this.#mesh(MANY, ['origin', 'speed', 'tint', 'way'], new ShaderMaterial({ vertexShader: flight, fragmentShader: looks, ...light, blendDst: OneMinusSrcAlphaFactor }));
    this.air.material.uniforms.uPixel = stage.air.pixel;
    this.air.renderOrder = 5;
    this.flashes = this.#mesh(FLASHES, ['origin', 'tint'], new ShaderMaterial({ ...flash, ...light, blendDst: OneFactor, depthTest: false }));
    this.flashes.layers.set(LAMPS);
    stage.scene.add(this.air, this.flashes);
  }

  /** @param {number} count @param {string[]} names @param {ShaderMaterial} material */
  #mesh(count, names, material) {
    const geometry = new InstancedBufferGeometry();
    const { index, attributes } = new PlaneGeometry(1, 1);
    geometry.setIndex(index).setAttribute('position', attributes.position);
    for (const name of names) geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(count * 4), 4));
    // Nothing has left yet.
    for (let i = 0; i < count; i++) geometry.attributes.origin.setW(i, 1e6);
    geometry.instanceCount = count;
    material.uniforms.uNow = this.#now;
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  /** @param {number} now the clock of the show */
  tick(now) {
    this.#now.value = now;
  }

  /**
   * @param {number} kind @param {[number, number, number]} from @param {[number, number, number]} speed
   * @param {Color} color @param {{ wait?: number, life: number, size: number, fall?: number, held?: number, tail?: number }} how
   */
  #add(kind, from, speed, color, { wait = 0, life, size, fall = 0, held = 2.3, tail = 0 }) {
    const { origin, speed: speeds, tint, way } = this.air.geometry.attributes;
    const i = this.#next++ % MANY;
    origin.setXYZW(i, ...from, this.#now.value + wait);
    speeds.setXYZW(i, ...speed, life);
    tint.setXYZW(i, color.r, color.g, color.b, size);
    way.setXYZW(i, fall, held, tail, kind);
    for (const attribute of [origin, speeds, tint, way]) attribute.needsUpdate = true;
  }

  /** A rocket goes up and bursts. @param {number} x @param {number} z @param {{ wait?: number, high?: number, wide?: number }} [how] */
  rocket(x, z, { wait = 0, high = between(9.5, 14), wide = between(3.6, 5.6) } = {}) {
    // Most are balls and some are rings. A willow is all gold, and hangs in the air until it goes out.
    const kind = Math.random();
    const [ring, willow] = [kind < 0.25, kind > 0.78];
    const [color, other] = willow ? [GOLD, PALE] : [pick(), pick()];
    const rise = between(0.5, 0.7);
    this.#add(SPARK, [x, 1, z], [0, ((high - 1) * 1.4) / (1 - Math.exp(-1.4 * rise)), 0], PALE, { wait, life: rise * 1.12, size: 0.2, held: 1.4, tail: 0.17 });
    const start = { wait: wait + rise };
    const count = 120;
    for (let i = 0; i < count; i++) {
      // Evenly over a ball, or around a ring with a little ball in it.
      const outer = !ring || i < 70;
      const up = ring ? (outer ? 0 : between(-1, 1)) : 1 - (2 * (i + 0.5)) / count;
      const angle = i * 2.39996;
      const flat = Math.sqrt(1 - up * up);
      const force = wide * 2.3 * (outer ? between(0.9, 1.06) : 0.5);
      const [a, b] = [Math.cos(angle) * flat * force, Math.sin(angle) * flat * force];
      this.#add(SPARK, [x, high, z], [a, up * force + (ring && outer ? a * 0.5 : 0), b], (willow ? i % 5 : i % 3) && outer ? color : other, {
        ...start, ...(willow ? { life: between(1.9, 2.9), fall: 4.6, tail: 0.42 } : { life: between(1.1, 1.8), fall: 3.2, tail: 0.13 }), size: 0.15,
      });
    }
    this.#add(GLOW, [x, high, z], [0, 0, 0], color, { ...start, life: 0.5, size: wide * 1.5 });
    const { origin, tint } = this.flashes.geometry.attributes;
    const i = this.#nextFlash++ % FLASHES;
    origin.setXYZW(i, x, 0, z, this.#now.value + start.wait);
    tint.setXYZW(i, color.r * 1.3, color.g * 1.3, color.b * 1.3, 17);
    origin.needsUpdate = tint.needsUpdate = true;
  }

  /** @param {number} x @param {number} y @param {number} z @param {{ wait?: number, count?: number }} [how] */
  confetti(x, y, z, { wait = 0, count = 130 } = {}) {
    for (let i = 0; i < count; i++) {
      const [angle, lean, force] = [Math.random() * Math.PI * 2, Math.random() * 0.75, between(8, 24)];
      this.#add(PAPER, [x, y, z], [Math.cos(angle) * Math.sin(lean) * force, Math.cos(lean) * force, Math.sin(angle) * Math.sin(lean) * force], CHEERFUL[i % 6], {
        wait: wait + Math.random() * 0.06, life: between(2.8, 4.4), size: between(0.13, 0.27), fall: 9, held: 1.9, tail: between(5, 13),
      });
    }
  }

  dispose() {
    for (const { geometry, material } of [this.air, this.flashes]) {
      geometry.dispose();
      material.dispose();
    }
  }
}
