/** Made-up days for the towns on this page, one for each kind of thing people watch. */

/**
 * @typedef {object} Day
 * @property {string} tab what its button says
 * @property {string} subject what the places are, for the prompt
 * @property {string} title the name in the middle of town
 * @property {string} about what a place, its crew and its signal stand for
 * @property {Record<string, import('../src/rules.js').RuleInput>} rules
 * @property {[name: string, crew: string[], question?: string][]} places only those with a question ever wait for an answer
 * @property {string[]} start the states at the beginning, one for each place that is there
 * @property {Record<string, string[]>} next what can follow a state; the first is where a place starts over
 * @property {Record<string, string[]>} notes
 * @property {[id: string, label: string, value: number, least: number, most: number, format?: string][]} numbers how much each one changes at a time
 * @property {[label: string, values: Record<string, number>]} bars
 * @property {string[]} finished what was done before you came
 */

/** @type {Record<string, Day>} */
export const days = {
  agents: {
    tab: 'Coding agents',
    subject: 'coding agents',
    title: 'Agents',
    about: 'Each task is a place and the agents on it are its crew. An orange signal goes up when one of them has a question for you.',
    rules: { ready: { label: 'Ready to merge' }, done: { label: 'Merged' }, failed: { label: 'Stuck' } },
    places: [
      ['Fix login redirect', ['coder', 'tester']],
      ['Upgrade Postgres', ['planner', 'coder'], 'Is ten minutes of downtime OK?'],
      ['CSV export', ['coder', 'tester', 'reviewer']],
      ['Dark mode', ['designer', 'coder'], 'Follow the system, or add a switch?'],
      ['Flaky checkout test', ['coder']],
      ['Rate limits', ['planner', 'coder', 'tester'], 'Limit by user or by API key?'],
      ['Invoice emails', ['coder', 'reviewer']],
      ['Search ranking', ['coder', 'tester']],
      ['Remove old API', ['planner', 'coder'], 'Two customers still call v1. Remove it?'],
      ['Image uploads', ['coder']],
      ['Audit log', ['coder', 'reviewer']],
    ],
    start: ['working', 'waiting', 'reviewing', 'planning', 'failed', 'working', 'ready'],
    next: { planning: ['working'], working: ['reviewing', 'reviewing', 'waiting', 'failed'], reviewing: ['ready', 'ready', 'working'], waiting: ['working'], ready: ['done'], done: [], failed: ['working'] },
    notes: {
      planning: ['Reading the issue', 'Listing the files to change'], working: ['Writing the change', 'Adding tests', 'Running the test suite'],
      reviewing: ['Reading the diff', 'Checking edge cases'], ready: ['All checks passed'], done: ['Merged to main'], failed: ['The same test failed three times'],
    },
    numbers: [['cost', 'Cost today', 18.4, 0.05, 0.6, 'USD'], ['tokens', 'Tokens', 4.2e6, 2e4, 2e5, 'compact']],
    bars: ['Open tasks', { Web: 4, API: 3, Data: 2 }],
    finished: ['Session timeout', 'Broken avatar', 'Slow dashboard', 'Typo in receipt'],
  },
  ci: {
    tab: 'CI runs',
    subject: 'workflow runs',
    title: 'acme/shop',
    about: 'Each workflow run is a place and its jobs are the crew. An orange signal goes up when a deploy waits for approval.',
    rules: { planning: { label: 'Queued' }, working: { label: 'Running' }, waiting: { label: 'Needs approval' }, done: { label: 'Passed' } },
    places: [
      ['Build web', ['install', 'bundle']],
      ['Deploy production', ['migrate', 'release'], 'Approve the production deploy?'],
      ['End-to-end tests', ['chromium', 'firefox', 'webkit']],
      ['Lint', ['eslint']],
      ['Build iOS', ['archive', 'sign']],
      ['Docker image', ['amd64', 'arm64']],
      ['Docs site', ['build']],
      ['Load test', ['ramp', 'soak']],
      ['Deploy staging', ['migrate', 'release']],
      ['Release 4.2', ['tag', 'publish'], 'Publish 4.2 to everyone?'],
      ['Security scan', ['codeql']],
    ],
    start: ['working', 'waiting', 'working', 'done', 'failed', 'working', 'planning'],
    next: { planning: ['working'], working: ['done', 'done', 'done', 'waiting', 'failed'], waiting: ['working'], done: [], failed: ['planning'] },
    notes: {
      planning: ['Waiting for a runner'], working: ['Installing packages', 'Running the jobs', 'Uploading the result'],
      done: ['Passed in 3m 12s', 'Passed in 6m 40s'], failed: ['2 tests failed', 'Ran out of memory'],
    },
    numbers: [['green', 'Green', 0.94, -0.01, 0.01, 'percent'], ['minutes', 'Runner minutes', 1840, 2, 19]],
    bars: ['Runs by branch', { main: 5, release: 2, 'pull requests': 14 }],
    finished: ['Build web', 'Lint', 'Docs site', 'Type check', 'Build iOS', 'Lint again'],
  },
  orders: {
    tab: 'Orders',
    subject: 'orders',
    title: 'Warehouse',
    about: 'Each order is a place and the people packing it are its crew. An orange signal goes up when an order is on hold.',
    rules: { planning: { label: 'New' }, working: { label: 'Packing' }, reviewing: { label: 'Checking' }, waiting: { label: 'On hold' }, ready: { label: 'For pickup' }, done: { label: 'Shipped' } },
    places: [
      ['Order 1042', ['Ada', 'Lin']],
      ['Order 1043', ['Noor']],
      ['Order 1044', ['Max'], 'The address has no house number'],
      ['Order 1045', ['Kit', 'Ivy']],
      ['Order 1046', ['Remy'], 'One lamp is out of stock. Send the rest?'],
      ['Order 1047', ['Uma']],
      ['Order 1048', ['Theo', 'Pia']],
      ['Order 1049', ['Sol']],
      ['Order 1050', ['Ravi']],
      ['Order 1051', ['Mika'], 'The card was declined'],
      ['Order 1052', ['Zoe']],
    ],
    start: ['done', 'ready', 'waiting', 'reviewing', 'working', 'working', 'planning'],
    next: { planning: ['working'], working: ['reviewing', 'reviewing', 'waiting'], reviewing: ['ready'], waiting: ['working'], ready: ['done'], done: [] },
    notes: {
      planning: ['Paid just now'], working: ['Picking 3 items', 'Packing the box', 'Printing the label'], reviewing: ['Weighing the parcel'],
      ready: ['The van comes at 16:00'], done: ['On its way'],
    },
    numbers: [['sales', 'Sales today', 2380, 18, 140, 'USD'], ['wait', 'Orders per hour', 23, -2, 2]],
    bars: ['Channel', { Web: 31, App: 22, Phone: 4 }],
    finished: ['Order 1037', 'Order 1038', 'Order 1039', 'Order 1040', 'Order 1041'],
  },
  servers: {
    tab: 'Servers',
    subject: 'servers',
    title: 'Production',
    about: 'Each server is a place that stays, and its services are the crew. An orange signal goes up when one is down.',
    rules: {
      up: { like: 'done', label: 'Up', keeps: false }, deploying: { like: 'working' }, checking: { like: 'reviewing' },
      down: { like: 'waiting', label: 'Down' }, done: { label: 'Fixed today' },
    },
    places: [
      ['api-1', ['nginx', 'node']],
      ['api-2', ['nginx', 'node'], 'No answer for 40 seconds'],
      ['worker-1', ['queue']],
      ['db-primary', ['postgres', 'backup']],
      ['db-replica', ['postgres']],
      ['cache', ['redis']],
      ['search', ['index', 'query'], 'Restarted three times'],
    ],
    start: ['up', 'down', 'up', 'checking', 'up', 'deploying', 'up'],
    next: { up: ['deploying', 'deploying', 'down'], deploying: ['checking'], checking: ['up'], down: ['checking'] },
    notes: { up: ['Up for 41 days', 'Answers in 38 ms'], deploying: ['Rolling out 4.2.1'], checking: ['Running health checks'] },
    numbers: [['requests', 'Requests a minute', 48200, -1500, 1700, 'compact'], ['errors', 'Errors', 0.004, -0.001, 0.001, 'percent']],
    bars: ['Load', { London: 62, Virginia: 48, Tokyo: 21 }],
    finished: ['Slow queries', 'Expired certificate'],
  },
};

const between = (/** @type {number} */ least, /** @type {number} */ most) => least + Math.random() * (most - least);
const pick = (/** @type {any[]} */ list) => list[Math.floor(Math.random() * list.length)];
/** As exact as the number it started from. @param {number} value @param {number} first */
const like = (value, first) => (Number.isInteger(first) ? Math.round(value) : Number(value.toFixed(first < 1 ? 3 : 2)));
/** Nothing is less than none, or more than all of it. @param {number} value @param {string} [format] */
const within = (value, format) => Math.min(format === 'percent' ? 1 : Infinity, Math.max(0, value));
const share = (/** @type {number} */ value) => Number(value.toFixed(2));
/** States in which a place gets further. */
const GROWS = new Set(['working', 'deploying']);
/** Seconds between one change and the next. */
const PACE = 2.6;

/**
 * Plays a day: first how things stand, then one change after another.
 * @param {Day} day @param {(message: any) => void} tell takes one message or a list @returns {() => void} stops the day
 */
export function play({ places, start, next, notes, numbers, bars: [label, values], finished }, tell) {
  const open = new Map();
  const idOf = (/** @type {string} */ name) => name.toLowerCase().replace(/\W+/g, '-');
  const noteOf = ([, , question], /** @type {string} */ state) => (notes[state] ? pick(notes[state]) : question);
  const begin = (place, /** @type {string} */ state) => {
    const [name, crew] = place;
    const progress = GROWS.has(state) ? share(between(0.2, 0.7)) : undefined;
    open.set(name, { place, state, progress: progress ?? 0 });
    return { type: 'place', id: idOf(name), name, state, ...(progress && { progress }), note: noteOf(place, state), crew };
  };

  const lines = numbers.map(([id, name, value, least, most, format]) => {
    const history = [value];
    while (history.length < 30) history.unshift(within(history[0] - between(least, most), format));
    return { id, label: name, format, history: history.map((some) => like(some, value)), first: value, value, least, most };
  });
  // Sent as one, so a slow computer shows it as it is instead of building it place by place.
  tell([
    { type: 'town', places: [] },
    ...finished.map((name, i) => ({ type: 'gone', id: `earlier-${i}`, name, state: 'done' })),
    ...lines.map(({ id, label: name, value, format, history }) => ({ type: 'stat', id, label: name, value, format, history })),
    { type: 'stat', id: 'bars', label, value: values },
    ...start.map((state, i) => begin(places[i], state)),
  ]);

  /** Who comes next. Whoever leaves goes to the back. */
  const spare = places.slice(start.length);
  let turn = 0;
  let last = '';
  const timer = setInterval(() => {
    if (++turn % 4 === 0) {
      const line = pick(lines);
      line.value = within(line.value + between(line.least, line.most), line.format);
      return tell({ type: 'stat', id: line.id, value: like(line.value, line.first) });
    }
    if (open.size < start.length) return tell(begin(spare.shift(), Object.keys(next)[0]));
    // Somebody always waits for an answer, because that is what a town is for.
    const asking = [...open].filter(([, { state }]) => !notes[state]);
    const name = pick([...open.keys()].filter((some) => some !== last && !(asking.length === 1 && asking[0][0] === some)));
    const now = open.get(name);
    const id = idOf(last = name);
    if (GROWS.has(now.state) && now.progress < 0.85) {
      now.progress = share(Math.min(0.95, now.progress + between(0.12, 0.3)));
      return tell({ type: 'place', id, progress: now.progress, note: noteOf(now.place, now.state) });
    }
    const choices = next[now.state].filter((state) => notes[state] || now.place[2]);
    if (!choices.length) {
      open.delete(name);
      spare.push(now.place);
      return tell({ type: 'gone', id });
    }
    now.state = pick(choices);
    if (GROWS.has(now.state) && now.progress >= 0.85) now.progress = 0.5;
    tell({ type: 'place', id, state: now.state, ...(GROWS.has(now.state) && { progress: now.progress }), note: noteOf(now.place, now.state) });
  }, PACE * 1000);
  return () => clearInterval(timer);
}
