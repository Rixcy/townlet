/**
 * The worlds a visitor can pick. The first three come with Townlet. The others are a few colours and
 * a word or two, and everything else is worked out from there.
 */

import { defineWorld } from '../src/world.js';
import { circuit } from '../src/worlds/circuit.js';
import { cove } from '../src/worlds/cove.js';
import { mesa } from '../src/worlds/mesa.js';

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
};

/** @type {Record<string, Choice>} */
export const worlds = {
  cove: { name: 'Cove', like: 'a harbour town on small islands', world: cove },
  mesa: { name: 'Mesa', like: 'an adobe town in the desert', world: mesa },
  circuit: { name: 'Circuit', like: 'a city of chips on a board', world: circuit },
  ...Object.fromEntries(Object.entries(inputs).map(([id, choice]) => [id, { ...choice, world: defineWorld(choice.input) }])),
};
