import { randomFrom } from './random.js';

/**
 * A made-up busy day at a software team, for looking at a town before there is anything to connect.
 * The same seed gives the same day.
 */

/** @typedef {import('./messages.js').Message} Message */
/** @typedef {import('./messages.js').CrewMember} CrewMember */

/**
 * @typedef {object} DayOptions
 * @property {string} [seed]
 * @property {number} [size] about how many places there are at once
 */

/** @typedef {{ id: string, name: string, state: string, progress: number, note: string, crew: CrewMember[], team: string, stays: number }} Job */

const jobs = [
  'Checkout', 'Search', 'Dark mode', 'Invoices', 'Login', 'Exports', 'Onboarding', 'Image resizing', 'Push alerts', 'Rate limits',
  'Audit log', 'Maps', 'Price rules', 'Offline mode', 'Webhooks', 'Settings', 'Backups', 'Comments', 'Two-step sign-in', 'Release notes',
  'Address book', 'Refunds', 'Video player', 'Status page', 'Translations', 'Shipping labels', 'Calendar sync', 'Error pages', 'Feature flags', 'Gift cards',
];
const people = ['Ada', 'Lin', 'Max', 'Noor', 'Sol', 'Kit', 'Ivy', 'Bo', 'Remy', 'Uma', 'Theo', 'Pia', 'Juno', 'Ravi', 'Mika', 'Zoe'];
const teams = ['Web', 'Platform', 'Mobile', 'Data'];
const notes = {
  planning: ['Sketching the steps', 'Reading the ticket', 'Looking at how others do it'],
  working: ['Writing the first version', 'Adding tests', 'Fixing an edge case', 'Moving the old data over', 'Cleaning up names', 'Making it faster'],
  reviewing: ['Reading the change', 'Running the full test suite', 'Trying it on a phone', 'Checking the wording'],
  waiting: ['Which plan should this use?', 'Can this go out on a Friday?', 'Is this the right wording?', 'Two designs. Pick one?'],
  ready: ['Approved', 'All checks passed', 'Good to go'],
  done: ['Shipped'],
  failed: ['The build broke', 'A test keeps failing', 'Ran out of memory'],
};
const news = ['Main is green again', 'Version 4.2 is out', 'Lunch is here', 'The nightly run took 9 minutes', 'New record: 14 shipped before noon'];

/** About how many seconds a place stays in each state, and what can come next. A state that is listed twice is twice as likely. */
const course = {
  planning: { stays: [12, 26], next: ['working'] },
  working: { stays: [30, 80], next: ['reviewing', 'reviewing', 'reviewing', 'reviewing', 'waiting', 'waiting', 'failed'] },
  reviewing: { stays: [18, 40], next: ['ready', 'ready', 'ready', 'working', 'waiting'] },
  waiting: { stays: [22, 48], next: ['working', 'working', 'reviewing'] },
  ready: { stays: [12, 24], next: ['done'] },
  done: { stays: [26, 60], next: ['gone'] },
  failed: { stays: [16, 34], next: ['working', 'gone'] },
};

/**
 * One message after another, with the seconds to wait before each. It never ends.
 * @param {DayOptions} [options]
 * @returns {Generator<{ wait: number, message: Message }, never>}
 */
export function* busyDay({ seed = 'monday', size = 12 } = {}) {
  const random = randomFrom(seed);
  const between = (/** @type {number} */ min, /** @type {number} */ max) => min + random() * (max - min);
  /** @template T @param {readonly T[]} list @returns {T} */
  const pick = (list) => list[Math.floor(random() * list.length)];

  /** @type {Map<string, Job>} */
  const open = new Map();
  let count = 0;
  let done = 0;
  let tests = 31200;
  let cost = 41.5;
  const history = { tests: [tests], cost: [cost] };

  const enterState = (/** @type {Job} */ job, /** @type {string} */ state) => {
    job.state = state;
    job.note = pick(notes[state]);
    const [min, max] = course[state].stays;
    job.stays = between(min, max);
    if (state === 'done') job.crew = job.crew.slice(0, 1);
  };
  const join = (/** @type {Job} */ job) => {
    const name = pick(people.filter((person) => !job.crew.some((member) => member.name === person)));
    job.crew = [...job.crew, { id: name, name, note: pick(notes.working) }];
  };
  const start = (state = 'planning') => {
    const taken = new Set([...open.values()].map((job) => job.name));
    const free = jobs.filter((name) => !taken.has(name));
    /** @type {Job} */
    const job = { id: `job-${++count}`, name: free.length ? pick(free) : `Task ${count}`, state, progress: 0, note: '', crew: [], team: pick(teams), stays: 0 };
    enterState(job, state);
    for (let i = between(1, 4); i > 0; i--) join(job);
    open.set(job.id, job);
    return job;
  };
  /** @returns {import('./messages.js').PlaceInput} */
  const show = (/** @type {Job} */ { stays, team, ...job }) => ({ ...job, facts: { Team: team, Branch: job.name.toLowerCase().replace(/\W+/g, '-') } });
  /** @returns {Message[]} */
  const stats = () => {
    const busy = Object.fromEntries(teams.map((team) => [team, 0]));
    for (const { team, crew } of open.values()) busy[team] += crew.length;
    return [
      { type: 'stat', id: 'shipped', label: 'Shipped today', value: done },
      { type: 'stat', id: 'tests', label: 'Tests run', value: tests, format: 'compact', history: history.tests },
      { type: 'stat', id: 'cost', label: 'Cost today', value: cost, format: 'USD', history: history.cost },
      { type: 'stat', id: 'teams', label: 'Who is busy', value: busy },
    ];
  };

  // The day is well under way when you look in. What was shipped this morning is gone, but not forgotten.
  const first = Math.floor(random() * jobs.length);
  for (; done < 8; done++) yield { wait: 0, message: { type: 'gone', id: `job-${++count}`, name: jobs[(first + done * 7) % jobs.length], state: 'done' } };
  for (const state of ['working', 'working', 'reviewing', 'waiting', 'ready', 'planning', 'working', 'done']) {
    if (open.size >= size) break;
    const job = start(state);
    job.progress = { planning: 0, done: 1, ready: 1, reviewing: 0.9 }[state] ?? between(0.15, 0.8);
    if (state === 'done') done++;
  }
  while (open.size < size * 0.8) start('working').progress = between(0.1, 0.8);
  for (let i = 0; i < 40; i++) {
    history.tests.unshift(history.tests[0] - between(120, 760));
    history.cost.unshift(Math.max(2, history.cost[0] - between(0.3, 1.5)));
  }
  yield { wait: 0, message: { type: 'town', places: [...open.values()].map(show) } };
  for (const message of stats()) yield { wait: 0, message };

  for (let turn = 1; ; turn++) {
    const wait = between(1.4, 3.4);
    let slept = false;
    /** The first message of a turn waits, the others come along with it. @param {Message} message */
    const say = (message) => {
      const next = { wait: slept ? 0 : wait, message };
      slept = true;
      return next;
    };

    for (const job of [...open.values()]) {
      job.stays -= wait;
      if (job.state === 'working') job.progress = Math.min(0.96, job.progress + wait / between(60, 130));
      if (job.stays > 0) continue;
      const next = pick(course[job.state].next);
      if (next === 'gone') {
        open.delete(job.id);
        yield say({ type: 'gone', id: job.id });
        continue;
      }
      if (next === 'done') [job.progress, done] = [1, done + 1];
      enterState(job, next);
      yield say({ type: 'place', ...show(job) });
      if (next === 'done') yield say({ type: 'stat', id: 'shipped', value: done });
    }

    const job = pick([...open.values()]);
    if (job?.state === 'working') {
      if (random() < 0.3 && job.crew.length < 5) join(job);
      else if (random() < 0.12 && job.crew.length > 1) job.crew = job.crew.slice(1);
      job.note = pick(notes.working);
      yield say({ type: 'place', ...show(job) });
    }
    if (open.size < size && random() < 0.55) yield say({ type: 'place', ...show(start()) });
    if (random() < 0.035) yield say({ type: 'news', text: pick(news) });
    if (turn % 3 === 0) {
      tests += Math.round(between(80, 900));
      cost += between(0.1, 0.9);
      history.tests = [...history.tests, tests].slice(-60);
      history.cost = [...history.cost, cost].slice(-60);
      for (const message of stats()) yield say(message);
    }
    if (!slept) yield say({ type: 'stat', id: 'shipped', value: done });
  }
}

/**
 * Plays a busy day to a town, or to anything else that takes messages.
 *
 *     const stop = simulate(town);
 *
 * @param {{ apply: (message: any) => void }} town
 * @param {DayOptions & { speed?: number }} [options] a `speed` of 2 is twice as fast
 * @returns {() => void} stops the day
 */
export function simulate(town, { speed = 1, ...options } = {}) {
  const day = busyDay(options);
  /** @type {ReturnType<typeof setTimeout>} */
  let timer;
  const next = () => {
    const { wait, message } = day.next().value;
    if (!wait) {
      town.apply(message);
      return next();
    }
    timer = setTimeout(() => {
      town.apply(message);
      next();
    }, (wait * 1000) / speed);
  };
  next();
  return () => clearTimeout(timer);
}
