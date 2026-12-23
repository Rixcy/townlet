import {
  AddEquation, CustomBlending, DataTexture, DoubleSide, LinearFilter, MeshDepthMaterial,
  MeshLambertMaterial, OneFactor, OneMinusSrcAlphaFactor, RedFormat, RepeatWrapping, ShaderMaterial,
  Vector2, Vector3, Vector4,
} from 'three';
import { GLOWS, LOOP, MOVES, SURFACES } from './kit.js';
import { randomFrom } from './random.js';

/** @typedef {Record<string, { value: any }>} Uniforms */

/** A table of numbers as constants for a shader, such as MOVE_SWAY. @param {string} kind @param {Record<string, number>} table */
const constants = (kind, table) => Object.entries(table).map(([name, value]) => `const int ${kind}_${name.toUpperCase()} = ${value};`).join('\n');

/** What every shader here shares. */
export const helpers = /* glsl */ `
uniform highp sampler2D uColors;
uniform sampler2D uNoise;
uniform float uTime;
uniform float uNight;
/** 0 while the town stands, 1 when it is a map seen from straight above. */
uniform float uAbove;
const float LOOP = ${LOOP}.;
/** Turns this many times in a loop when multiplied by the time. */
const float SPIN = 6.2831853 / LOOP;
/** A colour of the world as it looks now, by day, or now when it shines. */
const int NOW = 0, BY_DAY = 1, SHINING = 2;
${constants('MOVE', MOVES)}
${constants('GLOW', GLOWS)}
${constants('SURFACE', SURFACES)}
vec3 townColor(float slot, int row) {
  return texelFetch(uColors, ivec2(int(slot + .5), row), 0).rgb;
}
float townNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  return texture2D(uNoise, (i + f * f * (3. - 2. * f) + .5) / 64.).r;
}
`;

/** Moves a piece by itself, and brings it in or takes it away while its plot changes. */
const moves = /* glsl */ `
attribute vec4 paint;
attribute vec4 kind;
attribute vec3 pivot;
attribute vec4 motion;
#ifdef TOWN_LIFE
attribute vec2 life;
uniform float uClock;
uniform float uTumble;
#endif
float townAge = 0.;

vec3 townMove(vec3 p) {
  int move = int(kind.y + .5);
  float t = uTime * motion.y + motion.z;
  vec3 d = p - pivot;
  if (move == MOVE_SWAY) {
    float bend = max(d.y, 0.) * motion.x;
    p.x += sin(t) * bend;
    p.z += cos(t * 2.) * bend * .4;
  } else if (move == MOVE_SMOKE) {
    float k = fract(t);
    townAge = k;
    float size = smoothstep(0., .22, k) * (1. - smoothstep(.5, 1., k)) * (.5 + k);
    p = pivot + d * size + motion.x * vec3(.24 * k * k, k, -.12 * k * k);
    p.xz += sin(k * 7. + motion.z * 40. + vec2(0., 1.6)) * k * .22;
  } else if (move == MOVE_FLAME) {
    float f = sin(t * 9.) * .6 + sin(t * 14. + 1.7) * .4;
    p = pivot + d * vec3(1. - f * .07, 1. + f * motion.x, 1. - f * .07);
    p.x += sin(t * 5. + d.y * 2.) * d.y * .07;
  } else if (move == MOVE_WAVE) {
    float far = length(d.xz);
    vec2 side = far > .001 ? vec2(-d.z, d.x) / far : vec2(0.);
    p.xz += side * sin(t - far * 3.4) * far * motion.x * 1.6;
    p.y -= far * far * .05;
    // From straight above an upright flag is only a line, so there it leans back.
    p -= vec3(normal.x, 0., normal.z) * sign(normal.x + normal.z) * d.y * uAbove;
  } else if (move == MOVE_PULSE) {
    townAge = fract(t);
    p = pivot + d * vec3(.2 + .8 * townAge, 1., .2 + .8 * townAge);
  }
  #ifdef TOWN_LIFE
    float came = clamp((uClock - life.x) / .5, 0., 1.);
    float went = clamp((uClock - life.y) / mix(.42, .9, uTumble), 0., 1.);
    float k = came - 1.;
    float size = (1. + 2.4 * k * k * k + 1.4 * k * k) * step(.001, came);
    d = p - pivot;
    float tip = went * uTumble * (fract(pivot.x * 7.31 + pivot.z * 3.17) - .5) * 3.4;
    d.xy = mat2(cos(tip), sin(tip), -sin(tip), cos(tip)) * d.xy;
    size *= mix(1. - went * went, 1. - smoothstep(.55, 1., went), uTumble);
    p = pivot + d * size;
    p.y += k * k * .9 - max(pivot.y, 0.) * went * went * uTumble;
  #endif
  return p;
}
`;

const vertexHead = /* glsl */ `
attribute vec4 rim;
#ifdef USE_INSTANCING
attribute float wearer;
#endif
varying vec3 vPaint;
varying vec3 vTrue;
varying vec4 vShine;
varying vec4 vRim;
varying vec3 vWorld;
varying float vUp;
flat varying int vSurface;
`;

const vertexPaint = /* glsl */ `
{
  // A flag that leans back catches the light from above.
  if (int(kind.y + .5) == MOVE_WAVE) vNormal = mix(vNormal, normalMatrix * vec3(0., 1., 0.), uAbove);
  float slot = paint.x, shine = paint.y, shade = paint.w / 100.;
  #ifdef USE_INSTANCING
    // Whoever wears a piece brings its colour. If it shines in that colour, the shine comes along.
    if (kind.w > .5) {
      if (shine == slot) shine = wearer;
      slot = wearer;
    }
  #endif
  vPaint = townColor(slot, NOW) * shade;
  vTrue = townColor(slot, BY_DAY) * shade;
  int glows = int(kind.x + .5);
  float on = 0.;
  if (glows == GLOW_ALWAYS) on = 1.;
  // Each window waits for its own moment, so a street lights up one by one.
  else if (glows == GLOW_NIGHT) on = smoothstep(motion.z * .55 + .2, motion.z * .55 + .35, uNight);
  else if (glows == GLOW_BLINK) on = .12 + .88 * smoothstep(.42, .58, abs(fract(uTime * motion.y + motion.z) * 2. - 1.));
  vShine = vec4(townColor(shine, SHINING), on * rim.w * 3.);
  vRim = vec4(rim.xyz, paint.z / 255.);
  vSurface = int(kind.z + .5);
  mat4 place = modelMatrix;
  #ifdef USE_INSTANCING
    place = modelMatrix * instanceMatrix;
  #endif
  vWorld = (place * vec4(transformed, 1.)).xyz;
  vUp = normalize(mat3(place) * objectNormal).y;
}
`;

export const fragmentHead = /* glsl */ `
uniform sampler2D uLamps;
uniform vec3 uLampArea;
uniform vec4 uHaze;
uniform vec2 uHazeReach;
uniform float uClouds;
varying vec3 vWorld;

vec3 townLamps(vec3 at, vec3 color) {
  vec3 lamp = texture2D(uLamps, (at.xz - uLampArea.xy) * uLampArea.z + .5).rgb;
  return lamp * color * (1. - .8 * smoothstep(1.5, 8., at.y));
}
float townClouds(vec3 at) {
  float cloud = townNoise(at.xz * .055 + uTime * vec2(64., 32.) / LOOP);
  return 1. - .2 * uClouds * smoothstep(.52, .8, cloud) * (1. - .7 * uNight);
}
vec3 townHaze(vec3 color, vec3 at) {
  float far = smoothstep(uHazeReach.x, uHazeReach.y, length(at.xz - uLampArea.xy));
  return mix(color, uHaze.rgb, far * uHaze.a);
}
`;

const fragmentPaint = /* glsl */ `
varying vec3 vPaint;
varying vec3 vTrue;
varying vec4 vShine;
varying vec4 vRim;
varying float vUp;
flat varying int vSurface;
uniform vec4 uEdge;
uniform float uEdgeWidth;
uniform float uFill;

float townLine() {
  vec3 near = min(vRim.xyz / max(fwidth(vRim.xyz) * uEdgeWidth, vec3(1e-4)), 1.);
  return 1. - min(near.x, min(near.y, near.z));
}
`;

const fragmentLight = /* glsl */ `
{
  float seat = mix(mix(.7, 1., smoothstep(-.4, 1.5, vWorld.y)), 1., smoothstep(.4, .9, vUp));
  outgoingLight *= seat * townClouds(vWorld) * uFill;
  outgoingLight += townLamps(vWorld, vTrue) * (.65 + .35 * vUp);
  float line = townLine();
  outgoingLight = mix(outgoingLight, uEdge.a < 0. ? outgoingLight * (1. - uEdge.a) : uEdge.rgb, line * min(abs(uEdge.a), 1.));
  outgoingLight = mix(outgoingLight, vShine.rgb * max(vShine.a, .001), min(vShine.a * 1.4, 1.));
  outgoingLight = townHaze(outgoingLight, vWorld);
  #ifdef TOWN_CLEAR
    diffuseColor.a = vRim.w;
    if (vSurface == SURFACE_GHOST) {
      outgoingLight = vTrue * 1.15;
      diffuseColor.a = .07 + .75 * line;
    } else if (vSurface == SURFACE_SHADE) {
      float r = length(vRim.xy * 2. - 1.);
      outgoingLight = vec3(0.);
      diffuseColor.a *= pow(max(1. - r, 0.), 1.4);
    }
  #endif
}
`;

/** Paints a built-in three.js material by number and lets its pieces move. */
function patch(material, uniforms, defines, { depth = false } = {}) {
  material.defines = { ...material.defines, ...defines };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const swap = (stage, chunk, code) => {
      shader[stage] = shader[stage].replace(`#include <${chunk}>`, code);
    };
    if (depth) {
      swap('vertexShader', 'common', `#include <common>\n${helpers}${moves}`);
      swap('vertexShader', 'begin_vertex', /* glsl */ `
        vec3 transformed = townMove(position);
        int move = int(kind.y + .5);
        if (move == MOVE_SMOKE || move == MOVE_FLAME) transformed = pivot;`);
      return;
    }
    swap('vertexShader', 'common', `#include <common>\n${helpers}${moves}${vertexHead}`);
    swap('vertexShader', 'begin_vertex', `vec3 transformed = townMove(position);\n${vertexPaint}`);
    swap('fragmentShader', 'common', `#include <common>\n${helpers}${fragmentHead}${fragmentPaint}`);
    swap('fragmentShader', 'color_fragment', 'diffuseColor.rgb = vPaint;');
    swap('fragmentShader', 'opaque_fragment', `${fragmentLight}\n#include <opaque_fragment>`);
  };
  return material;
}

/** Light you can see: halos around lamps, beams, and rings that ask to be noticed. */
const shineShader = {
  vertexShader: /* glsl */ `
    ${helpers}${moves}
    attribute vec4 rim;
    varying vec3 vColor;
    varying vec2 vSpot;
    varying float vStrength;
    flat varying int vSurface;
    void main() {
      vSurface = int(kind.z + .5);
      vColor = townColor(paint.x, SHINING);
      vSpot = rim.xy * 2. - 1.;
      float strength = mix(motion.x, 1., uNight);
      vec3 p = townMove(position);
      vec4 view = modelViewMatrix * vec4(p, 1.);
      if (vSurface == SURFACE_HALO) {
        float size = motion.w;
        #ifdef TOWN_LIFE
          size *= smoothstep(life.x, life.x + .5, uClock) * (1. - smoothstep(life.y, life.y + .4, uClock));
        #endif
        view = modelViewMatrix * vec4(pivot, 1.);
        view.xy += vSpot * size;
        view.z += 1.5;
        strength *= paint.z / 255.;
      } else if (vSurface == SURFACE_RAY) {
        vSpot = vec2(0., distance(p, pivot) / motion.y);
        strength *= motion.w;
      } else {
        strength = (1. - townAge) * smoothstep(0., .1, townAge);
      }
      vStrength = strength;
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: /* glsl */ `
    ${helpers}
    varying vec3 vColor;
    varying vec2 vSpot;
    varying float vStrength;
    flat varying int vSurface;
    void main() {
      float a = vStrength;
      // In the dark light adds up. By day it needs to cover what is behind it to show at all.
      float cover = mix(.9, .15, uNight);
      if (vSurface == SURFACE_HALO) a *= pow(max(1. - length(vSpot), 0.), 1.8);
      else if (vSurface == SURFACE_RAY) a *= pow(max(1. - vSpot.y, 0.), 1.3) * .5;
      else cover = 1.;
      if (a < .004) discard;
      gl_FragColor = vec4(vColor, 1.);
      #include <colorspace_fragment>
      a = min(a, 1.);
      gl_FragColor = vec4(gl_FragColor.rgb * a, a * cover);
    }`,
};

/** Lamps, painted from above into the map of light. */
const lampShader = {
  vertexShader: /* glsl */ `
    ${helpers}
    attribute vec3 spot;
    attribute vec4 power;
    attribute vec2 life;
    uniform float uClock;
    varying vec3 vSpot;
    varying vec3 vLight;
    void main() {
      vSpot = spot;
      float wobble = sin(uTime * 1720. * SPIN + position.x * 3.) * .6 + sin(uTime * 2670. * SPIN + position.z) * .4;
      float strength = power.y * mix(power.z, 1., uNight) * (1. + wobble * power.w);
      strength *= smoothstep(life.x, life.x + .6, uClock) * (1. - smoothstep(life.y, life.y + .4, uClock));
      vLight = townColor(power.x, SHINING) * strength;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vSpot;
    varying vec3 vLight;
    void main() {
      float pool = pow(max(1. - length(vSpot.xy), 0.), 1.6);
      float width = max(vSpot.y, .06);
      float beam = smoothstep(1., .35, abs(vSpot.x) / width) * smoothstep(1., .55, vSpot.y) * smoothstep(0., .08, vSpot.y);
      gl_FragColor = vec4(vLight * mix(pool, beam, vSpot.z), 1.);
    }`,
};

/** @typedef {Record<'solid' | 'clear' | 'depth' | 'shine' | 'lamp', import('three').Material>} MaterialSet */
/** @typedef {MaterialSet & { clock: { value: number }, tumble: { value: number } }} ChangingSet a set with a clock of its own */

/** The materials of one town. They share what they know about time, colour and light. */
export class Materials {
  /** @type {ChangingSet[]} */ #spare = [];

  /** @param {import('./palette.js').Palette} palette @param {import('three').Texture} lamps */
  constructor(palette, lamps) {
    /** @type {Uniforms} */
    this.shared = {
      uColors: { value: palette.texture },
      uNoise: { value: noise() },
      uTime: { value: 0 },
      uNight: { value: 0 },
      uAbove: { value: 0 },
      uLamps: { value: lamps },
      uLampArea: { value: new Vector3(0, 0, 0.01) },
      uHaze: { value: new Vector4() },
      uHazeReach: { value: new Vector2(30, 80) },
      uClouds: { value: 1 },
      uEdge: { value: new Vector4(1, 1, 1, -0.2) },
      uEdgeWidth: { value: 1.2 },
      uFill: { value: 1 },
    };
    /** For everything that is not changing right now. */
    this.settled = this.#set({});
  }

  /** A set of its own for something that is changing. Move its `clock` to play the change. @returns {ChangingSet} */
  borrow() {
    const spare = this.#spare.pop();
    if (spare) return spare;
    const own = { uClock: { value: 0 }, uTumble: { value: 0 } };
    return { ...this.#set({ TOWN_LIFE: '' }, own), clock: own.uClock, tumble: own.uTumble };
  }

  /** Sets are kept for the next change, so their shaders are only ever compiled once. */
  giveBack(/** @type {ChangingSet} */ set) {
    this.#spare.push(set);
  }

  /** @param {Record<string, string>} defines @param {Uniforms} [own] @returns {MaterialSet} */
  #set(defines, own = {}) {
    const uniforms = { ...this.shared, ...own };
    const light = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, transparent: true, depthWrite: false, side: DoubleSide };
    const lamp = { ...uniforms, uClock: own.uClock ?? { value: 0 } };
    return {
      solid: patch(new MeshLambertMaterial(), uniforms, defines),
      clear: patch(new MeshLambertMaterial({ transparent: true, depthWrite: false }), uniforms, { ...defines, TOWN_CLEAR: '' }),
      depth: patch(new MeshDepthMaterial(), uniforms, defines, { depth: true }),
      shine: new ShaderMaterial({ ...shineShader, uniforms, defines, ...light, blendDst: OneMinusSrcAlphaFactor }),
      lamp: new ShaderMaterial({ ...lampShader, uniforms: lamp, ...light, blendDst: OneFactor, depthTest: false }),
    };
  }

  dispose() {
    for (const { solid, clear, depth, shine, lamp } of [this.settled, ...this.#spare]) {
      for (const material of [solid, clear, depth, shine, lamp]) material.dispose();
    }
    this.shared.uNoise.value.dispose();
  }
}

/** A small square of random greys that repeats in both directions. */
function noise() {
  const random = randomFrom('noise');
  const size = 64;
  const texture = new DataTexture(Uint8Array.from({ length: size * size }, () => random() * 256), size, size, RedFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
