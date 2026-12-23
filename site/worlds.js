/**
 * The worlds a visitor can pick. The first three come with Townlet. The others are what the page is
 * really about: a few colours and a word or two, and everything else is worked out from there.
 */

import { defineWorld } from '../src/world.js';
import { circuit } from '../src/worlds/circuit.js';
import { cove } from '../src/worlds/cove.js';
import { mesa } from '../src/worlds/mesa.js';
import { parts } from './letters.js';

/** @typedef {import('../src/world.js').World} World */
/** @typedef {import('../src/world.js').WorldInput} WorldInput */

/**
 * @typedef {object} Choice
 * @property {string} name
 * @property {string} like how you would say it to someone: "Make it …"
 * @property {WorldInput} [input] what `defineWorld` gets, for the worlds that do not come with Townlet
 * @property {World} world
 */

/** @type {Record<string, { name: string, like: string, input: WorldInput }>} */
const inputs = {
  candy: {
    name: 'Candy', like: 'a candy shop',
    input: {
      id: 'candy', air: 'bubbles',
      day: { ground: '#ffd1e3', water: '#8fd8ff', wall: '#fff6ec', roof: '#ff6fa3', accent: '#7ccfff' },
    },
  },
  winter: {
    name: 'Winter', like: 'a village in the snow',
    input: {
      id: 'winter', air: 'snow',
      day: { ground: '#f1f6fb', water: '#6fa9cf', wall: '#f7e6cd', roof: ['#c9483f', '#3f7f63', '#4f6fae', '#d99a3a'], accent: '#c9483f', leaf: ['#3f7f63', '#2f6a5a', '#dfeaf2'] },
    },
  },
  sakura: {
    name: 'Sakura', like: 'a town in cherry blossom',
    input: {
      id: 'sakura', air: 'petals', shape: 'round',
      day: { ground: '#bfd8a4', water: '#7cc5c6', wall: '#fbf4ea', roof: ['#46566b', '#6b4f5f', '#3f5f5c'], accent: '#e8668f', leaf: ['#ffb9d2', '#ff9fc4', '#ffd8e6'], beam: '#5a3b3a', flower: ['#ffffff', '#ff9fc4'] },
    },
  },
  moon: {
    name: 'Moon', like: 'a base on the moon',
    input: {
      id: 'moon', around: 'space', air: 'none', shape: 'round',
      day: { ground: '#c3c6d6', water: '#10142e', deep: '#080a1c', wall: '#f4f6fc', roof: ['#ff7a4d', '#4a86ff', '#ffc24a', '#8b7bff'], accent: '#ff7a4d', leaf: ['#7f86a8', '#9aa0bf', '#5fd0b0'], beam: '#6b7394', soil: '#8d91a8', haze: '#0b0e22' },
    },
  },
  ember: {
    name: 'Ember', like: 'a forge on a lava field',
    input: {
      id: 'ember', air: 'sparks', shape: 'hex',
      day: { ground: '#4b3f4a', water: '#f0561d', shallow: '#ffb03a', deep: '#a3260c', wall: '#8d7a7c', roof: '#d8412f', accent: '#ff7a2f', haze: '#7a2a14' },
      night: { water: '#d8410f', shallow: '#ffb03a', deep: '#6e1606', foam: '#ffd87a', haze: '#2a0d0c' },
    },
  },
  neon: {
    name: 'Neon', like: 'a neon city at night',
    input: {
      id: 'neon', around: 'grid', air: 'sparks', look: { fill: 0.6, edges: { color: 'accent', width: 1.1, strength: 0.6 } },
      day: { ground: '#3a1d6e', water: '#1d0b3d', shallow: '#ff3cac', foam: '#ff3cac', wall: '#5a35a6', roof: ['#ff3cac', '#2de2e6', '#f9c80e'], accent: '#ff6ad5', light: '#ff9cf0', haze: '#2a0f52' },
    },
  },
  paper: {
    name: 'Paper', like: 'an ink drawing on paper',
    input: {
      id: 'paper', around: 'land', air: 'none', shape: 'round', look: { edges: { color: 'accent', width: 1.3, strength: 0.9 }, clouds: 0, haze: 0.9 },
      day: { ground: '#fffaf0', water: '#fbf4e4', shallow: '#fffaf0', deep: '#f3e8d2', wall: '#fffdf8', roof: ['#f3e3c7', '#e7ecec', '#f7d9d0'], accent: '#2b2a33', leaf: ['#eef0e2', '#e4ecdf'], beam: '#e9e2d3', haze: '#f4eee0' },
    },
  },
  pixel: {
    name: 'Pixel', like: 'an old video game',
    input: {
      id: 'pixel', air: 'none', look: { pixel: 4 },
      day: { ground: '#58c04a', water: '#3d7bff', wall: '#ffe9b8', roof: '#ff4d3d', accent: '#ffb01f' },
    },
  },
};

/** @type {Record<string, Choice>} */
export const worlds = {
  cove: { name: 'Cove', like: 'a harbour town on small islands', world: cove },
  mesa: { name: 'Mesa', like: 'an adobe town in the desert', world: mesa },
  circuit: { name: 'Circuit', like: 'a city of chips on a board', world: circuit },
  ...Object.fromEntries(Object.entries(inputs).map(([id, choice]) => [id, { ...choice, world: defineWorld(choice.input) }])),
};

/** The sun stands where it lights up the fronts of the letters. */
const light = { from: /** @type {[number, number, number]} */ ([-0.24, 0.66, 0.86]), sun: 1.12, sky: 1.06 };

/** A word reads best on six-sided plots. Circuit is made for square ones, so here it gets a board that fits. @param {import('../src/kit.js').Kit} kit @param {{ wild: boolean }} info */
function board(kit, { wild }) {
  kit.tile('metal', 0.14, -0.98, { grow: 0.22, shade: 0.9 });
  kit.tile('soil', 0.62, -0.86, { grow: 0.02 });
  kit.tile('trace', 0.07, -0.42, { grow: 0.05, glow: 0.45 });
  kit.tile('ground', 0.26, -0.26, { grow: 0.12, round: 0.08 });
  for (let i = 0; i < 8; i++) {
    const [angle, near, far] = [(Math.floor(kit.random(0, 6)) + 0.5) * (Math.PI / 3), kit.random(0.6, 2), kit.random(2.8, 4.3)];
    const [ax, az, bx, bz] = [Math.cos(angle) * near, Math.sin(angle) * near, Math.cos(angle) * far, Math.sin(angle) * far];
    kit.bar('trace', [ax, 0.005, az], [bx, 0.005, bz], 0.07, { lit: 'trace' });
    for (const [x, z] of [[ax, az], [bx, bz]]) kit.post('metal', [0.12, 0.05], [x, 0, z], { sides: 10 });
  }
  if (wild) return;
  kit.post('path', [2.9, 0.04], [-0.6, 0, -0.6], { sides: 6 });
  for (let i = 0; i < 6; i++) kit.box('ember', [0.12, 0.05, 0.5], [i * 0.24 + 0.55, 0.01, 2.75], { lit: 'ember' });
}

/** A world whose halls are letters. @param {World} world @returns {World} */
export const lettered = ({ day, night, ...world }) => defineWorld({
  ...world, day, night,
  ...(world.shape === 'square' ? { shape: 'hex' } : {}),
  light: { ...world.light, ...light },
  parts: { ...world.parts, ...parts, ...(world.id === 'circuit' ? { ground: board } : {}) },
});

/** The same town as a drawing. Every colour is ink or paper. */
export const blueprint = (() => {
  const sheet = { ...cove.day };
  for (const name of Object.keys(sheet)) sheet[name] = '#2f66c4';
  Object.assign(sheet, { ground: '#3a72cf', wall: '#4680dc', roof: '#2f66c4', water: '#2456ae', shallow: '#5f92ea', deep: '#1f4d9f', foam: '#a9c8ff', ink: '#e4eeff', haze: '#1f4d9f', sun: '#ffffff', sky: '#ffffff', light: '#ffffff', smoke: '#7fa8f2' });
  for (const name of ['planning', 'working', 'reviewing', 'waiting', 'ready', 'done', 'failed', 'flame', 'ember']) sheet[name] = '#e4eeff';
  return defineWorld({
    id: 'blueprint', around: 'grid', air: 'none', light, day: sheet, night: sheet,
    look: { edges: { color: 'ink', width: 1.15, strength: 0.85 }, clouds: 0, haze: 0.9 },
    parts: { ...cove.parts, ...parts },
  });
})();
