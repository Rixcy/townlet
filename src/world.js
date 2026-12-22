import { AIR } from './air.js';
import { AROUND } from './around.js';
import { SHAPES } from './layout.js';
import { paletteProblem, palettes } from './palette.js';

/** @typedef {import('./kit.js').Kit} Kit */
/** @typedef {import('./palette.js').Colors} Colors */

/**
 * What a part is told besides its kit. Which of these are set depends on the part.
 * @typedef {object} Info
 * @property {string} name the place's name
 * @property {string} state the place's state
 * @property {number} level how far along it is, from 1 to 5
 * @property {boolean} busy whether someone is at work here, so chimneys smoke and windows glow
 * @property {number} index which one this is, counting from 0
 * @property {boolean} awake whether the one who lives here is at work
 * @property {number} room how much space there is around it: 0.7 to 1.1 for a bush or a tree, 2.4 for a pond or a hill
 * @property {number} length how long a bridge has to be
 * @property {number} done how many places have finished
 * @property {'crew' | 'reviewer' | 'clearer'} role who a worker is
 * @property {'nothing' | 'rubble' | 'keepsake'} cargo what the wagon carries
 * @property {boolean} wild whether the plot is empty
 */

/** @typedef {(kit: Kit, info: Info) => void} Part */

/**
 * Every part of a world, and what it is for. Leave any of them out and the default world's is used.
 */
const PARTS = {
  ground: 'the plot itself, under everything else',
  bridge: 'joins two plots, drawn along z from this one to the next',
  wild: 'one thing that grows on empty land',
  landmark: 'the middle of town',
  keepsake: 'what a finished place leaves in the middle of town',
  site: 'a place that is still being planned',
  hall: 'the place itself, taller at each level from 1 to 5',
  works: 'the crane and scaffolding of a place that is being built',
  tower: 'watches over a place that is being reviewed',
  signal: 'says that a place needs someone',
  bunting: 'says that a place is ready',
  flag: 'says that a place is done',
  ruin: 'what is left of a place that failed or is being cleared',
  home: 'where one of the crew lives',
  worker: 'one person, facing the front',
  wagon: 'brings the clearing crew, facing the front',
  roamer: 'passes by now and then, facing the front',
};

/** How to get around: along the strips between plots, or over them. */
const TRAVEL = ['road', 'air'];

/**
 * How the whole picture is drawn. Leave it out for the usual look.
 * @typedef {object} Look
 * @property {{ color?: string, width?: number, strength?: number }} [edges] a line around every piece: its palette colour, its width in pixels and how strong it is, from 0 to 1
 * @property {number} [fill] how bright the faces are; near 0 leaves only the edges, like a wireframe
 * @property {number} [haze] how much haze lies over the edge of town, from 0 to 1
 * @property {number} [clouds] how dark the shadows of the clouds are; 1 is normal, 0 is a clear sky
 * @property {number} [pixel] how large one pixel is, for a picture made of blocks
 */

/**
 * @typedef {object} WorldInput
 * @property {string} id
 * @property {Colors} [day] colours by day; the ones you leave out are made from the ones you give
 * @property {Colors} [night] colours by night; made from the day when you leave them out
 * @property {keyof typeof SHAPES} [shape] the shape of a plot: 'hex', 'round' or 'square'
 * @property {string} [around] what the plots stand in: 'water', 'land', 'grid' or 'space'
 * @property {string | { day: string, night: string }} [air] what drifts by: 'petals', 'fireflies', 'snow', 'rain', 'dust', 'bubbles', 'sparks' or 'none'
 * @property {'road' | 'air' | { wagon: 'road' | 'air', roamer: 'road' | 'air' }} [travel] whether the wagon and the roamers keep to the strips between plots or fly over them
 * @property {{ from?: [number, number, number], sun?: number, sky?: number }} [light] where the sun stands and how strong it is; 1 is normal
 * @property {Look} [look]
 * @property {Record<string, Part>} [parts]
 * @property {Record<string, import('./rules.js').RuleInput>} [rules]
 */

/** @typedef {ReturnType<typeof defineWorld>} World */

/**
 * Describes a world: its colours, its shapes and its rules. Everything except the id is optional.
 * @param {WorldInput} world
 */
export function defineWorld(world) {
  const { id, day, night, shape = 'hex', around = 'water', air = 'none', travel = 'road', light, look = {}, parts = {}, rules = {} } = world;
  const fail = (/** @type {string} */ problem) => {
    throw new TypeError(`Townlet: the world "${id ?? '?'}" ${problem}.`);
  };
  const oneOf = (/** @type {string} */ what, /** @type {string} */ value, /** @type {string[]} */ list) => {
    if (!list.includes(value)) fail(`has ${what} "${value}". Choose from: ${list.join(', ')}`);
  };
  if (typeof id !== 'string' || !id) fail('needs an id');
  for (const [name, colors] of Object.entries({ day, night })) {
    const problem = colors && paletteProblem(colors);
    if (problem) fail(`has a palette for the ${name} that ${problem}`);
  }
  oneOf('the shape', shape, Object.keys(SHAPES));
  oneOf('the surroundings', around, AROUND);
  const drifts = typeof air === 'string' ? { day: air, night: air } : air;
  oneOf('the air', drifts.day, AIR);
  oneOf('the air', drifts.night, AIR);
  const ways = typeof travel === 'string' ? { wagon: travel, roamer: travel } : travel;
  oneOf('a wagon that travels by', ways.wagon, TRAVEL);
  oneOf('a roamer that travels by', ways.roamer, TRAVEL);
  for (const [name, draw] of Object.entries(parts)) {
    oneOf('a part called', name, Object.keys(PARTS));
    if (typeof draw !== 'function') fail(`needs its part "${name}" to be a function`);
  }
  return Object.freeze({
    id, shape, around, look, parts, rules,
    air: drifts,
    travel: ways,
    light: { from: /** @type {[number, number, number]} */ ([-0.46, 0.74, 0.6]), sun: 1, sky: 1, ...light },
    ...palettes(day, night),
  });
}
