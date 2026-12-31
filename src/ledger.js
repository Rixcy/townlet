import { wordsFor } from './rules.js';

/** What is true right now: the places, the numbers and the news. It knows nothing about drawing. */

/** @typedef {import('./rules.js').Rule} Rule */
/** @typedef {import('./messages.js').Known} Known */

/**
 * @typedef {object} Member
 * @property {string} id @property {string} name
 * @property {string} [role] @property {string} [state] @property {string} [note]
 * @property {boolean} awake
 */

/**
 * @typedef {object} Place
 * @property {string} id @property {string} name
 * @property {string} state @property {Rule} rule
 * @property {number} level from 0 to 5
 * @property {number} [progress] from 0 to 1, if anyone said
 * @property {string} note
 * @property {Member[]} crew
 * @property {string} [link]
 * @property {[string, string][]} facts
 * @property {number} since when it got its state, in milliseconds
 */

/**
 * @typedef {object} Stat
 * @property {string} id @property {string} label
 * @property {number | string | [string, number][]} value
 * @property {string} format
 * @property {number[]} history
 */

/** @typedef {{ text: string, place?: string, source?: string, state?: string, color: string, at: number }} News */
/** @typedef {{ id: string, name: string }} Keepsake */

const RESTING = new Set(['resting', 'idle', 'done', 'asleep', 'finished', 'stopped']);
const KEEPSAKES = 9;
const NEWS = 24;
const HISTORY = 120;

export class Ledger {
  /** @type {Map<string, Place>} */ places = new Map();
  /** @type {Map<string, Stat>} */ stats = new Map();
  /** @type {News[]} newest first */ news = [];
  /** @type {Keepsake[]} newest first */ keepsakes = [];
  /** How many places have finished. */
  done = 0;

  /** @param {Record<string, Rule>} rules @param {() => number} [clock] */
  constructor(rules, clock = Date.now) {
    this.rules = rules;
    this.clock = clock;
  }

  /** Forgets everything. @param {Record<string, Rule>} rules what states look like from now on */
  clear(rules) {
    this.rules = rules;
    this.places.clear();
    this.stats.clear();
    this.news = [];
    this.keepsakes = [];
    this.done = 0;
  }

  /** A copy in the same form as the data that came in. @returns {import('./messages.js').TownMessage} */
  snapshot() {
    return {
      type: 'town',
      places: [...this.places.values()].map(({ rule, level, since, crew, facts, ...place }) => ({
        ...place, crew: crew.map(({ awake, ...member }) => member), facts: Object.fromEntries(facts),
      })),
      stats: [...this.stats.values()].map(({ value, history, ...stat }) => ({
        ...stat, value: Array.isArray(value) ? Object.fromEntries(value) : value, history: [...history],
      })),
      news: [...this.news].reverse().map(({ text, source, state }) => ({ type: 'news', text, place: source, state })),
    };
  }

  /**
   * Takes in checked messages.
   * @param {Known[]} messages
   * @param {boolean} [old] this is how things stand, so it is not news
   * @returns {Map<string, string>} each changed place and its last state, even when it just left
   */
  apply(messages, old = false) {
    /** @type {Map<string, string>} */
    const changed = new Map();
    for (const message of messages) {
      if (message.type === 'all') {
        const here = new Set(message.places.map((place) => place.id));
        for (const id of [...this.places.keys()]) if (!here.has(id)) this.#gone({ id }, changed);
        for (const place of message.places) this.#place(place, changed, old);
      } else if (message.type === 'place') this.#place(message, changed, old);
      else if (message.type === 'gone') this.#gone(message, changed);
      else if (message.type === 'stat') this.#stat(message);
      else if (message.type === 'news') this.#tell(message.text, message.place, message.state);
    }
    return changed;
  }

  /** @param {string} state @returns {Rule} */
  ruleFor(state) {
    return Object.hasOwn(this.rules, state) ? this.rules[state] : { ...this.rules.working, label: wordsFor(state) };
  }

  /** @param {import('./messages.js').KnownPlace} message @param {Map<string, string>} changed @param {boolean} old */
  #place(message, changed, old) {
    const { type, crew, ...fields } = message;
    const before = this.places.get(fields.id);
    const state = fields.state ?? before?.state ?? 'working';
    const rule = this.ruleFor(state);
    const progress = 'progress' in fields ? (fields.progress ?? undefined) : before?.progress;
    // Without progress a hall is as tall as its state suggests, and never shrinks.
    const level = progress === undefined ? Math.max(rule.level, before?.level ?? 0) : rule.level === 5 ? 5 : 1 + Math.floor(progress * 4.99);
    /** @type {Place} */
    const place = {
      name: fields.id, note: '', facts: [], since: this.clock(), crew: [],
      ...before, ...fields,
      state, rule, progress, level,
    };
    if (crew) place.crew = crew.map((member) => ({ ...member, awake: !RESTING.has(member.state ?? '') }));
    if (before && before.state !== state) place.since = this.clock();
    this.places.set(place.id, place);

    if (before?.state !== state) {
      if (!old) this.#tell(rule.label.toLowerCase(), place.id, state);
      if (rule.keeps) this.#keep(place);
    }
    if (!before || lookOf(before) !== lookOf(place)) changed.set(place.id, state);
  }

  /** @param {{ id: string, state?: string, name?: string }} message @param {Map<string, string>} changed */
  #gone({ id, state, name }, changed) {
    const place = this.places.get(id);
    if (state && this.ruleFor(state).keeps && !place?.rule.keeps) this.#keep({ id, name: name ?? place?.name ?? id });
    if (!place) return;
    this.places.delete(id);
    // Clearing a finished place doesn't undo its completion. An unanswered request, though, is gone.
    changed.set(id, state ?? (place.rule.keeps ? place.state : 'gone'));
  }

  /** @param {import('./messages.js').KnownStat} message */
  #stat({ id, label, value, format, history }) {
    const before = this.stats.get(id);
    const past = history ?? before?.history ?? [];
    const numbers = typeof value === 'number' && !history && value !== past[past.length - 1] ? [...past, value].slice(-HISTORY) : past;
    this.stats.set(id, {
      id, value, history: numbers,
      label: label ?? before?.label ?? id,
      format: format ?? before?.format ?? 'number',
    });
  }

  /** @param {Keepsake} place */
  #keep({ id, name }) {
    if (this.keepsakes.some((keepsake) => keepsake.id === id)) return;
    this.done++;
    this.keepsakes = [{ id, name }, ...this.keepsakes].slice(0, KEEPSAKES);
  }

  /** @param {string} text @param {string} [source] @param {string} [state] */
  #tell(text, source, state) {
    const color = state ? this.ruleFor(state).color : 'muted';
    const place = source && (this.places.get(source)?.name ?? source);
    this.news = [{ text, place, source, state, color, at: this.clock() }, ...this.news].slice(0, NEWS);
  }
}

/** Everything about a place that can be seen in town. @param {Place} place */
const lookOf = ({ state, level, crew, name }) => JSON.stringify([state, level, name, crew.map(({ id, role, awake }) => [id, role, awake])]);
