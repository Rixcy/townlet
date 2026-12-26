import {
  DataTexture, DataUtils, HalfFloatType, LinearFilter, Mesh, MeshLambertMaterial, PlaneGeometry, RedFormat,
} from 'three';
import { distanceTo } from './layout.js';
import { fragmentHead, helpers } from './materials.js';

/** What can lie around the plots. */
export const AROUND = ['water', 'land', 'grid', 'space'];

/** How far below the plots it lies. */
const LEVEL = -0.85;

/** The shore is kept as a map of distances: this many cells a side, one unit each. */
const CELLS = 224;
/** Further out than this, the sea is as deep as it gets. */
const FAR = 34;

const vertexHead = /* glsl */ `
varying vec3 vWorld;
`;

const fragmentColor = /* glsl */ `
uniform sampler2D uShore;
uniform vec3 uShallow;
uniform vec3 uWater;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uShallowDay;
uniform vec3 uWaterDay;

/** How far this spot is from the nearest plot. */
float townShore(vec2 p) {
  return texture2D(uShore, p / ${CELLS}. + .5).r;
}
/** A line of a grid, always about as wide on the screen. */
float townGrid(vec2 p, float width) {
  vec2 near = abs(fract(p - .5) - .5) / max(fwidth(p), 1e-6);
  return 1. - min(min(near.x, near.y) / width, 1.);
}
`;

/** What each kind of surroundings looks like. Every branch sets \`color\`, \`lit\` and \`plain\`. */
const surfaces = {
  water: /* glsl */ `
    float slow = townNoise(p * .16 + uTime * vec2(64., 128.) / LOOP);
    float quick = townNoise(p * .42 - uTime * vec2(192., 128.) / LOOP);
    float swell = slow * .65 + quick * .35 - .5;
    float d = shore + swell * .9;
    color = mix(uShallow, uWater, smoothstep(-.1, 1.7, d));
    color = mix(color, uDeep, smoothstep(3., 24., shore + swell * 9.));
    plain = mix(uShallowDay, uWaterDay, smoothstep(-.1, 1.7, d));
    // Foam: a line that hugs the shore, and a broken one that washes in and out beside it. It stays a line around land that has yet to rise.
    float wash = sin(uTime * 210. * SPIN + slow * 14.);
    float edge = (1. - smoothstep(.02, .16, shore - .33 - .05 * wash)) * smoothstep(-.6, -.15, shore);
    float second = shore - .72 - .16 * wash - swell * .5;
    float rings = (1. - smoothstep(.03, .1, abs(second))) * smoothstep(.4, .55, quick + slow * .25 - .08);
    // Glints, longest across the screen.
    vec2 across = vec2(p.x - p.y, (p.x + p.y) * 2.6);
    float glint = townNoise(across * .55 + uTime * vec2(128., 64.) / LOOP) * townNoise(across * .37 - uTime * vec2(64., 128.) / LOOP);
    glint = smoothstep(.56, .62, glint) * smoothstep(1.2, 4., shore);
    lit = max(edge * .8, rings * .55) + glint * .45;
    color += swell * .05;`,
  land: /* glsl */ `
    float drift = townNoise(p * .09);
    float grain = townNoise(p * 1.7);
    float ripple = sin((p.x * .8 + p.y * .35) * 1.5 + drift * 11.);
    color = mix(uWater, uDeep, smoothstep(2., 40., shore + drift * 14.));
    color = mix(uShallow, color, smoothstep(-.2, 1.6, shore + drift - .5));
    color *= 1. + (smoothstep(.55, 1., ripple) - smoothstep(-.55, -1., ripple)) * .055 * smoothstep(1., 5., shore) + (grain - .5) * .04;
    plain = uWaterDay;`,
  grid: /* glsl */ `
    color = mix(uWater, uDeep, smoothstep(2., 60., shore));
    plain = uWaterDay;
    float fine = townGrid(p / 1.35, 1.1);
    // Now and then a pulse runs along a line.
    vec2 cell = floor(p / 1.35 + .5);
    float along = fract(p.x / 90. - uTime * 60. / LOOP + townNoise(vec2(cell.y * 7.3, 3.)) * 5.);
    float up = fract(p.y / 90. - uTime * 48. / LOOP + townNoise(vec2(cell.x * 5.1, 9.)) * 5.);
    float run = pow(along, 14.) * townGrid(vec2(.5, p.y / 1.35), 1.6) * step(.62, townNoise(vec2(cell.y * 3.1, 20.)));
    run += pow(up, 14.) * townGrid(vec2(p.x / 1.35, .5), 1.6) * step(.62, townNoise(vec2(cell.x * 2.7, 40.)));
    color = mix(color, uShallow, fine * .5);
    lit = run;`,
  space: /* glsl */ `
    float cloud = townNoise(p * .045) * .6 + townNoise(p * .12 + 9.) * .4;
    color = mix(uDeep, uWater, smoothstep(.35, .85, cloud));
    vec2 cell = floor(p * .9);
    vec2 spot = vec2(townNoise(cell * 3.7), townNoise(cell * 5.3 + 11.));
    float star = 1. - smoothstep(.0, .09, distance(fract(p * .9), .2 + spot * .6));
    lit = star * step(.62, townNoise(cell * 1.9 + 5.)) * (.55 + .45 * sin(uTime * 300. * SPIN + spot.x * 40.));
    plain = vec3(0.);
    shaded = 0.;`,
};

/** The sea, sand, grid or sky that a town stands in. It knows where the shore is. */
export class Around {
  #far = new Float32Array(CELLS * CELLS).fill(FAR);

  /** @param {string} kind one of AROUND @param {import('./materials.js').Materials} materials */
  constructor(kind, materials) {
    this.shore = new DataTexture(new Uint16Array(CELLS * CELLS), CELLS, CELLS, RedFormat, HalfFloatType);
    this.shore.minFilter = this.shore.magFilter = LinearFilter;
    this.#share();
    /** @type {import('./materials.js').Uniforms} */
    this.colors = {
      uShallow: { value: null }, uWater: { value: null }, uDeep: { value: null }, uFoam: { value: null },
      uShallowDay: { value: null }, uWaterDay: { value: null },
    };
    const uniforms = { ...materials.shared, ...this.colors, uShore: { value: this.shore } };
    const material = new MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexHead}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${helpers}${fragmentHead}${fragmentColor}`)
        .replace('#include <color_fragment>', /* glsl */ `
          vec2 p = vWorld.xz;
          float shore = townShore(p);
          vec3 color, plain;
          float lit = 0., shaded = 1.;
          ${surfaces[kind]}
          diffuseColor.rgb = color;`)
        .replace('#include <opaque_fragment>', /* glsl */ `
          outgoingLight = mix(color, outgoingLight * townClouds(vWorld), shaded);
          outgoingLight += townLamps(vWorld, plain) * .9;
          outgoingLight = mix(outgoingLight, uFoam, clamp(lit, 0., 1.));
          outgoingLight = townHaze(outgoingLight, vWorld);
          #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `around:${kind}`;
    this.mesh = new Mesh(new PlaneGeometry(700, 700), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = LEVEL;
    this.mesh.receiveShadow = true;
  }

  /** @param {import('./palette.js').Palette} palette @param {number} night */
  paint(palette, night) {
    const { uShallow, uWater, uDeep, uFoam, uShallowDay, uWaterDay } = this.colors;
    uShallow.value = palette.at('shallow', night);
    uWater.value = palette.at('water', night);
    uDeep.value = palette.at('deep', night);
    uFoam.value = palette.at('foam', night);
    uShallowDay.value = palette.at('shallow', 0);
    uWaterDay.value = palette.at('water', 0);
  }

  /**
   * Adds plots of one shape.
   * @param {{ x: number, z: number }[]} middles
   * @param {import('./maths.js').Flat[]} outline
   */
  addLand(middles, outline) {
    const distance = distanceTo(outline);
    const reach = Math.max(...outline.map(([x, z]) => Math.hypot(x, z)));
    for (const middle of middles) this.#measure(middle, distance, reach);
    this.#share();
  }

  /** @param {{ x: number, z: number }} middle @param {(x: number, z: number) => number} distance @param {number} reach how far its corners are from the middle */
  #measure({ x, z }, distance, reach) {
    const range = (middle) => {
      const at = Math.floor(middle + CELLS / 2);
      return [Math.max(0, at - FAR), Math.min(CELLS - 1, at + FAR)];
    };
    const [[left, right], [top, bottom]] = [range(x), range(z)];
    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++) {
        const at = j * CELLS + i;
        const [dx, dz] = [i + 0.5 - CELLS / 2 - x, j + 0.5 - CELLS / 2 - z];
        // Most spots are nearer to another plot than they can be to this one.
        if (Math.sqrt(dx * dx + dz * dz) - reach >= this.#far[at]) continue;
        const far = distance(dx, dz);
        if (far < this.#far[at]) this.#far[at] = far;
      }
    }
  }

  /** Sends the distances to the graphics card, as half floats because those blend everywhere. */
  #share() {
    const data = /** @type {Uint16Array} */ (this.shore.image.data);
    for (let i = 0; i < data.length; i++) data[i] = DataUtils.toHalfFloat(this.#far[i]);
    this.shore.needsUpdate = true;
  }

  dispose() {
    this.shore.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
