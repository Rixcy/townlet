/** Townlet turns a stream of JSON into a small living town. */

/**
 * @typedef {import('./town.js').Town} Town
 * @typedef {import('./town.js').TownOptions} TownOptions
 * @typedef {import('./simulator.js').SimulationOptions} SimulationOptions
 * @typedef {import('./messages.js').Message} Message
 * @typedef {import('./messages.js').PlaceInput} Place
 * @typedef {import('./messages.js').CrewMember} CrewMember
 * @typedef {import('./messages.js').StatInput} Stat
 * @typedef {import('./rules.js').RuleInput} Rule
 * @typedef {import('./world.js').World} World
 * @typedef {import('./world.js').WorldInput} WorldInput
 * @typedef {import('./world.js').Part} Part
 * @typedef {import('./kit.js').Kit} Kit
 */

export { createTown } from './town.js';
export { defineWorld } from './world.js';
export { busyDay, simulate } from './simulator.js';
export { cove } from './worlds/cove.js';
export { mesa } from './worlds/mesa.js';
export { circuit } from './worlds/circuit.js';
