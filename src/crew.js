import { HALL, homeAt, HOMES, SIGNAL } from './architect.js';
import { beside, clamp } from './maths.js';
import { hash } from './random.js';

/** @typedef {import('./figures.js').Figure} Figure */
/** @typedef {import('./maths.js').Flat} Flat */

/**
 * One stop on someone's round.
 * @typedef {object} Stop
 * @property {Flat} at
 * @property {number} stay seconds
 * @property {'hammer' | 'look' | 'hop' | 'stand'} [does]
 * @property {Flat} [facing]
 */

const PACE = 0.95;
/** No more people than this walk around on one plot. */
const MOST = 12;
/** Nobody walks through the hall. */
const WALLS = 2.5;

const hall = /** @type {Flat} */ ([HALL[0], HALL[2]]);
const fire = /** @type {Flat} */ ([SIGNAL[0], SIGNAL[2]]);
const table = /** @type {Flat} */ ([HALL[0] + 1.9, HALL[2] + 1.9]);
const pile = /** @type {Flat} */ ([1.5, 1.35]);

/**
 * What the crew does in each of the ways a rule can name. Everyone gets their own round, from their
 * number and where they live.
 * @type {Record<string, (i: number, home: Flat) => Stop[]>}
 */
const rounds = {
  build: (i, home) => [
    { at: beside(hall, i % 2 ? 92 + i * 5 : -8 - i * 4, 2.75), stay: 5 + (i % 3) * 1.5, does: 'hammer', facing: hall },
    { at: beside(pile, i * 70, 0.7), stay: 1.6, does: 'stand', facing: pile },
    { at: beside(hall, i % 2 ? 70 : 14, 2.7), stay: 4.5, does: 'hammer', facing: hall },
    { at: home, stay: 1.2, does: 'look' },
  ],
  gather: (i) => [
    { at: beside(table, i * 62 + 40, 1.05), stay: 9, does: 'look', facing: table },
    { at: beside(table, i * 62 + 66, 1.15), stay: 7, does: 'look', facing: table },
  ],
  inspect: (i) => [-25, 15, 50, 90, 125].map((angle, stop) => ({
    at: beside(hall, angle + i * 9, 2.75 + (i % 2) * 0.5), stay: 2.4 + ((i + stop) % 3), does: 'look', facing: hall,
  })),
  wait: (i) => [
    { at: beside(fire, -70 + i * 48, 1.5), stay: 6 + (i % 3), does: 'stand', facing: fire },
    { at: beside(fire, -58 + i * 48, 1.6), stay: 1.6, does: 'hop' },
  ],
  cheer: (i) => [
    { at: beside([1.1, 1.1], i * 63, 1.15), stay: 2.6, does: 'hop' },
    { at: beside([1.1, 1.1], i * 63 + 30, 1.25), stay: 3.5, does: 'look', facing: hall },
  ],
  rest: (i, home) => [
    { at: home, stay: 9 + (i % 4), does: 'look' },
    { at: beside(home, 200 + i * 20, 0.8), stay: 6, does: 'look' },
  ],
};

/** Where someone should be, and what they do there, at any moment of their round. @param {Stop[]} round @param {number} seconds */
function moment(round, seconds) {
  const legs = round.map((stop, i) => {
    const next = round[(i + 1) % round.length];
    return { stop, next, walk: Math.hypot(next.at[0] - stop.at[0], next.at[1] - stop.at[1]) / PACE };
  });
  let left = seconds % legs.reduce((sum, { stop, walk }) => sum + stop.stay + walk, 0);
  for (const { stop, next, walk } of legs) {
    if (left < stop.stay) return { at: stop.at, stop, since: left };
    left -= stop.stay;
    if (left < walk) {
      const share = left / walk;
      return { at: /** @type {Flat} */ ([stop.at[0] + (next.at[0] - stop.at[0]) * share, stop.at[1] + (next.at[1] - stop.at[1]) * share]) };
    }
    left -= walk;
  }
  return { at: round[0].at, stop: round[0], since: 0 };
}

/** The people of each place. Everyone you see in town is a real member of a crew. */
export class Crew {
  /** @type {Map<string, { cell: import('./layout.js').Cell, people: Map<string, Person> }>} */ #crews = new Map();

  /** @param {import('./figures.js').Figures} figures @param {import('./palette.js').Palette} palette */
  constructor(figures, palette) {
    this.figures = figures;
    this.palette = palette;
  }

  /**
   * Shows who works on a place and gives them something to do.
   * @param {import('./ledger.js').Place} place @param {import('./layout.js').Cell} cell @param {boolean} [settled] they have been at it all along
   */
  show(place, cell, settled = false) {
    const crew = this.#crews.get(place.id) ?? { cell, people: new Map() };
    this.#crews.set(place.id, Object.assign(crew, { cell }));
    const members = place.crew.filter((member) => member.awake).slice(0, MOST);
    const here = new Set(members.map((member) => member.id));
    for (const [id, person] of crew.people) if (!here.has(id)) person.leaving = true;
    for (const member of members) {
      const index = place.crew.indexOf(member);
      const kind = member.role === 'reviewer' || (!member.role && place.rule.crew === 'inspect') ? 'reviewer' : `crew ${hash(member.id) % 3}`;
      const old = crew.people.get(member.id);
      if (old && old.figure.kind !== kind) this.figures.remove(old.figure);
      const [hx, , hz] = homeAt(index % HOMES);
      const home = /** @type {Flat} */ ([hx * 0.78, hz * 0.78]);
      const person = old?.figure.kind === kind ? old : new Person(this.figures.add(kind, {
        color: this.palette.slot('crew', () => index),
        x: old?.figure.x ?? cell.x + home[0], z: old?.figure.z ?? cell.z + home[1], size: settled || old ? 1 : 0,
      }), hash(`${place.id}/${member.id}`) % 60);
      person.leaving = false;
      person.home = home;
      person.round = (rounds[place.rule.crew] ?? rounds.rest)(index, home);
      person.settled = settled;
      crew.people.set(member.id, person);
    }
  }

  /** Everyone goes home and does not come back. @param {string} id */
  leave(id) {
    for (const person of this.#crews.get(id)?.people.values() ?? []) person.leaving = true;
  }

  /** Everyone is gone at once. */
  clear() {
    for (const { people } of this.#crews.values()) for (const { figure } of people.values()) this.figures.remove(figure);
    this.#crews.clear();
  }

  /** @param {number} dt @param {number} now */
  tick(dt, now) {
    for (const [id, { cell, people }] of this.#crews) {
      for (const [member, person] of people) {
        person.tick(dt, now, cell);
        if (!person.gone) continue;
        this.figures.remove(person.figure);
        people.delete(member);
      }
      if (!people.size) this.#crews.delete(id);
    }
  }
}

class Person {
  leaving = false;
  /** Is where the round is right now, without walking there. */
  settled = false;
  /** @type {Stop[]} */ round = [];
  /** @type {Flat} */ home = [0, 0];

  /** @param {Figure} figure @param {number} phase */
  constructor(figure, phase) {
    this.figure = figure;
    this.phase = phase;
  }

  get gone() {
    return this.leaving && this.figure.size <= 0;
  }

  /** @param {number} dt @param {number} now @param {{ x: number, z: number }} cell */
  tick(dt, now, cell) {
    const { figure } = this;
    const { at, stop, since = 0 } = this.leaving ? { at: this.home, stop: undefined } : moment(this.round, now + this.phase);
    let [x, z] = [figure.x - cell.x, figure.z - cell.z];
    let [dx, dz] = [at[0] - x, at[1] - z];
    const away = Math.hypot(dx, dz);
    // They follow their round. When it changes they hurry over.
    const step = this.settled ? 1 : Math.min(1, (dt * PACE * (away > 0.4 ? 1.9 : 1.05)) / (away || 1));
    [x, z] = [x + dx * step, z + dz * step];
    const near = Math.hypot(x - hall[0], z - hall[1]);
    if (near < WALLS) [x, z] = [hall[0] + ((x - hall[0]) / (near || 1)) * WALLS, hall[1] + ((z - hall[1]) / (near || 1)) * WALLS];
    figure.x = cell.x + x;
    figure.z = cell.z + z;

    const walking = away > 0.06 && !this.settled;
    const beat = now + this.phase;
    let aim = figure.turn;
    figure.y = figure.tilt = 0;
    if (walking) {
      aim = Math.atan2(dx, dz);
      figure.y = Math.abs(Math.sin(beat * 7)) * 0.07;
      figure.tilt = 0.07;
    } else if (stop) {
      if (stop.facing) aim = Math.atan2(stop.facing[0] - x, stop.facing[1] - z);
      if (stop.does === 'hammer') figure.tilt = Math.max(0, Math.sin(beat * 6.5)) * 0.3;
      else if (stop.does === 'look') aim += Math.sin(beat * 0.6) * 0.5;
      else if (stop.does === 'hop') {
        figure.y = Math.abs(Math.sin(since * 4.6)) * 0.34;
        aim = Math.PI / 4 + Math.sin(since * 2) * 0.4;
      }
    }
    const swing = Math.atan2(Math.sin(aim - figure.turn), Math.cos(aim - figure.turn));
    figure.turn += swing * (this.settled ? 1 : Math.min(1, dt * 7));
    this.settled = false;
    const wanted = this.leaving && (away < 0.5 || figure.size < 1) ? -1 : 1;
    figure.size = clamp(figure.size + wanted * dt * 2.5);
  }
}
