/**
 * Colour maths, done in OKLab so that "a bit lighter" looks a bit lighter for every hue.
 * Colours go in and come out as '#rrggbb'.
 */

import { clamp } from './maths.js';

/** @typedef {[number, number, number]} Triple */

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Whether a value is a colour this module can read. @param {unknown} value */
export const isColor = (value) =>
  typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);

/**
 * Reads '#rgb' or '#rrggbb' as linear light, each channel from 0 to 1.
 * @param {string} color
 * @returns {Triple}
 */
export function linear(color) {
  const digits = color.length === 4 ? color.replace(/[^#]/g, '$&$&') : color;
  const n = parseInt(digits.slice(1), 16);
  return [toLinear((n >> 16) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}

/** @param {Triple} rgb linear light */
function hex(rgb) {
  return `#${rgb.map((v) => Math.round(toGamma(clamp(v)) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** @param {string} color @returns {Triple} */
function lab(color) {
  const [r, g, b] = linear(color);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** @param {Triple} value */
function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return hex([
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]);
}

/**
 * Blends two colours. An amount of 0 is all `a`, 1 is all `b`.
 * @param {string} a @param {string} b @param {number} amount
 */
export function mix(a, b, amount) {
  const from = lab(a);
  const to = lab(b);
  return fromLab(/** @type {Triple} */ (from.map((v, i) => v + (to[i] - v) * amount)));
}

/**
 * Nudges a colour: `light` is added to its lightness, `chroma` multiplies its strength and `hue`
 * turns it, in degrees.
 * @param {string} color
 * @param {{ light?: number, chroma?: number, hue?: number }} change
 */
export function tweak(color, { light = 0, chroma = 1, hue = 0 }) {
  const [L, a, b] = lab(color);
  const strength = Math.hypot(a, b) * chroma;
  const angle = Math.atan2(b, a) + (hue * Math.PI) / 180;
  return fromLab([clamp(L + light), Math.cos(angle) * strength, Math.sin(angle) * strength]);
}

/** How light a colour looks, from 0 (black) to 1 (white). @param {string} color */
export const lightness = (color) => lab(color)[0];
