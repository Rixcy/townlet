/**
 * Reads what comes in. Nothing here throws: a message that makes no sense gives a reason instead,
 * and fields nobody knows are left out.
 */

import { clamp } from './maths.js';

/**
 * @typedef {object} CrewMember someone who works on a place
 * @property {string} [id]
 * @property {string} name
 * @property {string} [role] 'reviewer' gets a different outfit; anything else is shown as text
 * @property {string} [state] 'resting' sends them into their tent
 * @property {string} [note] what they are doing
 */

/**
 * @typedef {object} PlaceInput anything that takes a while and has a state: a build, an order, a server
 * @property {string} id
 * @property {string} [name]
 * @property {string} [state] planning, working, reviewing, waiting, ready, done, failed, or a state from your rules
 * @property {number} [progress] from 0 to 1
 * @property {string} [note] one line about what is going on
 * @property {(string | CrewMember)[]} [crew]
 * @property {string} [link] where to read more
 * @property {Record<string, string | number>} [facts] anything else worth showing in the details
 */

/**
 * @typedef {object} StatInput a number for the board
 * @property {string} id
 * @property {string} [label]
 * @property {number | string | Record<string, number>} value several named numbers become bars
 * @property {string} [format] 'number', 'compact', 'percent', 'duration' or a currency such as 'USD'
 * @property {number[]} [history] earlier values, oldest first
 */

/**
 * @typedef {{ type: 'place' } & PlaceInput} PlaceMessage only send what changed
 * @typedef {{ type: 'gone', id: string, state?: string, name?: string }} GoneMessage
 * @typedef {{ type: 'stat' } & StatInput} StatMessage
 * @typedef {{ type: 'news', text: string, place?: string, state?: string }} NewsMessage
 * @typedef {{ type: 'town', places?: PlaceInput[], stats?: StatInput[], news?: (string | NewsMessage)[] }} TownMessage everything at once; places it leaves out are gone
 * @typedef {PlaceMessage | GoneMessage | StatMessage | NewsMessage | TownMessage} Message
 */

/**
 * What is left of a message once it has been checked.
 * @typedef {{ type: 'place', id: string, name?: string, state?: string, progress?: number | null, note?: string, crew?: (CrewMember & { id: string })[], link?: string, facts?: [string, string][] }} KnownPlace
 * @typedef {{ type: 'stat', id: string, label?: string, value: number | string | [string, number][], format?: string, history?: number[] }} KnownStat
 * @typedef {{ type: 'all', places: KnownPlace[] }} KnownPlaces
 * @typedef {KnownPlace | GoneMessage | KnownStat | NewsMessage | KnownPlaces} Known
 */

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isWord = (value) => (typeof value === 'string' && value !== '') || Number.isFinite(value);

/** Text of a sensible length, or nothing. @param {unknown} value @param {number} [most] */
const text = (value, most = 300) => (isWord(value) ? String(value).slice(0, most) : undefined);

/** Leaves out the fields that have no value. @template {object} T @param {T} fields @returns {T} */
const known = (fields) => /** @type {T} */ (Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)));

/** @param {unknown} list */
function readCrew(list) {
  if (!Array.isArray(list)) return undefined;
  const seen = new Set();
  return list.slice(0, 200).flatMap((member, i) => {
    const input = isObject(member) ? member : { name: member };
    const name = text(input.name ?? input.id, 120);
    if (!name) return [];
    let id = text(input.id, 200) ?? name;
    if (seen.has(id)) id = `${id}#${i}`;
    seen.add(id);
    return [known({ id, name, role: text(input.role, 60), state: text(input.state, 60), note: text(input.note) })];
  });
}

/** @param {any} input @returns {KnownPlace | string} */
function readPlace(input) {
  if (!isObject(input) || !isWord(input.id)) return 'a place needs an id';
  const progress = typeof input.progress === 'number' && Number.isFinite(input.progress) ? clamp(input.progress) : undefined;
  const link = text(input.link, 2000);
  return known({
    type: 'place',
    id: String(input.id),
    name: text(input.name, 200),
    state: text(input.state, 60),
    progress: input.progress === null ? null : progress,
    note: input.note === null || input.note === '' ? '' : text(input.note),
    crew: readCrew(input.crew),
    // Only addresses that lead to a page, because this one becomes a link.
    link: link && /^(https?:|\/|#|\.)/i.test(link) ? link : undefined,
    facts: isObject(input.facts)
      ? Object.entries(input.facts).filter(([, value]) => isWord(value)).slice(0, 24).map(([name, value]) => [name.slice(0, 60), String(value).slice(0, 200)])
      : undefined,
  });
}

/** @param {any} input @returns {KnownStat | string} */
function readStat(input) {
  if (!isObject(input) || !isWord(input.id)) return 'a stat needs an id';
  const bars = isObject(input.value)
    ? Object.entries(input.value).filter(([, value]) => Number.isFinite(value) && value >= 0).slice(0, 12)
    : undefined;
  const value = bars ?? (isWord(input.value) ? input.value : undefined);
  if (value === undefined || (bars && !bars.length)) return `the stat "${input.id}" needs a value`;
  return known({
    type: 'stat',
    id: String(input.id),
    label: text(input.label, 80),
    value,
    format: text(input.format, 20),
    history: Array.isArray(input.history) ? input.history.filter(Number.isFinite).slice(-240) : undefined,
  });
}

/** @param {any} input @returns {NewsMessage | string} */
function readNews(input) {
  const line = text(isObject(input) ? input.text : input, 200);
  if (!line) return 'news needs a text';
  return known({ type: 'news', text: line, place: text(input.place, 200), state: text(input.state, 60) });
}

/** @type {Record<string, (message: any) => Known | string>} */
const readers = {
  place: readPlace,
  stat: readStat,
  news: readNews,
  gone: (message) => (isWord(message.id) ? known({ type: 'gone', id: String(message.id), state: text(message.state, 60), name: text(message.name, 200) }) : 'a place that is gone needs an id'),
};

/**
 * Checks one message, or a list of them.
 * @param {unknown} input an object, a list, or JSON text
 * @returns {{ messages: Known[], problems: string[] }}
 */
export function readMessages(input) {
  /** @type {Known[]} */
  const messages = [];
  /** @type {string[]} */
  const problems = [];
  const keep = (/** @type {Known | string} */ result) => {
    if (typeof result === 'string') problems.push(result);
    else messages.push(result);
  };
  const list = (value) => (Array.isArray(value) ? value : []);

  let data = input;
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return { messages, problems: ['a message is not valid JSON'] };
    }
  }
  for (const message of Array.isArray(data) ? data : [data]) {
    if (!isObject(message)) problems.push('a message is not an object');
    else if (message.type === 'town') {
      const places = list(message.places).map(readPlace);
      places.filter((place) => typeof place === 'string').forEach(keep);
      if (Array.isArray(message.places)) messages.push({ type: 'all', places: places.filter((place) => typeof place !== 'string') });
      list(message.stats).map(readStat).forEach(keep);
      list(message.news).map(readNews).forEach(keep);
    } else if (Object.hasOwn(readers, message.type)) keep(readers[message.type](message));
    else problems.push(`there is no message of type "${String(message.type).slice(0, 40)}"`);
  }
  return { messages, problems };
}
