/** The few sums that more than one module needs. */

/** @typedef {[number, number]} Flat a spot on the ground, as x and z */
/** @typedef {[number, number, number]} Point a spot in the air, as x, y and z */

/** Keeps a number between 0 and 1. @param {number} v */
export const clamp = (v) => Math.min(1, Math.max(0, v));

/** Goes from 0 to 1 with a gentle start and a gentle end. @param {number} v */
export const smooth = (v) => v * v * (3 - 2 * v);

/**
 * The spot this far from another one. 0 degrees is towards +x, 90 is towards +z.
 * @param {Flat} from @param {number} degrees @param {number} far
 * @returns {Flat}
 */
export function beside([x, z], degrees, far) {
  const angle = (degrees * Math.PI) / 180;
  return [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
}
