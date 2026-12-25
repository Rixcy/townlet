/** The town at the top of the page, next to every message it gets. It shows a made-up day, or the CI of a real repository. */

import { asPlace, asStats } from '../examples/runs.js';
import { createTown } from '../src/town.js';
import { $, coloured, written } from './code.js';
import { days, play } from './days.js';
import { hour, onHour } from './theme.js';
import { worlds } from './worlds.js';

/** GitHub answers 60 questions an hour to someone who is not signed in. */
const EVERY = 65000;
/** More places than this do not fit next to each other in a town of this size. */
const MOST = 12;
const LINES = 40;

/** @param {HTMLElement} section */
export function live(section) {
  const [tabs, about, form, log] = ['.days', '.about p', '.about form', '.feed ol'].map((what) => $(what, section));
  const input = /** @type {HTMLInputElement} */ ($('input', form));
  const said = /** @type {HTMLOutputElement} */ ($('output', form));
  const world = /** @type {HTMLSelectElement} */ ($('select', section));
  const [night, flat] = [$('[name=night]', section), $('[name=flat]', section)];
  const on = (/** @type {Element} */ button) => button.getAttribute('aria-pressed') === 'true';

  /** @type {ReturnType<typeof createTown> | undefined} */
  let town;
  let stop = () => {};

  /** Sends one message or a list to the town and writes everything down. @param {any} messages */
  const tell = (messages) => {
    town?.apply(messages);
    for (const message of [messages].flat()) write(message);
    while (log.children.length > LINES) log.lastChild?.remove();
  };
  const write = (/** @type {any} */ message) => {
    const line = document.createElement('li');
    const code = document.createElement('code');
    // This is how it goes over the line, without what has no value. The past of a number is a long list that says little here.
    const { history, ...rest } = JSON.parse(JSON.stringify(message));
    code.append(coloured(written(rest)));
    line.append(code);
    log.prepend(line);
  };

  /** Clears the ground for another day, in the same town: a new one takes a second to set up. @param {string} title @param {typeof days[string]['rules']} rules */
  const open = (title, rules) => {
    stop();
    stop = () => {};
    log.replaceChildren();
    if (town) town.startOver({ title, rules });
    else town = createTown('#live', { title, rules, world: worlds[world.value].world, mode: on(night) ? 'night' : 'day', view: on(flat) ? '2d' : '3d' });
  };

  /** Asks GitHub how a repository is doing, now and every so often. @param {string} name */
  const follow = (name) => {
    open(name, { planning: { label: 'Queued' }, working: { label: 'Running' }, waiting: { label: 'Needs approval' }, done: { label: 'Passed' } });
    said.value = 'Asking GitHub…';
    let following = true;
    /** What was sent last, so only what changed goes out again. @type {Map<string, string>} */
    let known = new Map();
    const ask = async () => {
      if (document.hidden) return;
      let answer;
      try {
        const response = await fetch(`https://api.github.com/repos/${name}/actions/runs?per_page=30`);
        if (!following) return;
        if (response.status === 404) return (said.value = `GitHub has no public repository called ${name}.`);
        if (!response.ok) {
          const reset = Number(response.headers.get('x-ratelimit-reset'));
          const when = reset ? ` Try again after ${new Date(reset * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : '';
          return (said.value = response.status === 403 || response.status === 429 ? `GitHub allows 60 requests an hour, and yours are used up.${when}` : `GitHub answered with error ${response.status}.`);
        }
        answer = await response.json();
      } catch {
        if (following) said.value = 'GitHub cannot be reached from here.';
        return;
      }
      if (!following) return;
      // Skipped runs never ran, and what still runs matters more than what is over.
      const runs = answer.workflow_runs.filter((run) => run.conclusion !== 'skipped');
      if (!runs.length) return (said.value = `${name} has no recent workflow runs.`);
      const shown = runs.toSorted((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed')).slice(0, MOST);
      const messages = [...shown.map((run) => ({ type: 'place', ...asPlace(run) })), ...asStats(runs)];
      const fresh = new Map(messages.map((message) => [message.id, JSON.stringify(message)]));
      tell([
        ...(known.size ? [] : [{ type: 'town', places: [] }]),
        ...[...known.keys()].filter((id) => !fresh.has(id)).map((id) => ({ type: 'gone', id })),
        ...messages.filter(({ id }) => known.get(id) !== fresh.get(id)),
      ]);
      known = fresh;
      said.value = `${shown.length} of its latest runs. The page asks again every minute.`;
    };
    ask();
    const timer = setInterval(ask, EVERY);
    stop = () => {
      following = false;
      clearInterval(timer);
    };
  };

  /** @param {string} id a made-up day, or `github` */
  const show = (id) => {
    for (const button of tabs.children) button.setAttribute('aria-pressed', String(/** @type {HTMLElement} */ (button).dataset.day === id));
    const day = days[id];
    form.hidden = Boolean(day);
    about.hidden = !day;
    if (!day) return form.requestSubmit();
    about.textContent = `${day.about} This is sample data.`;
    open(day.title, day.rules);
    stop = play(day, tell);
  };

  for (const [id, { tab }] of [...Object.entries(days), ['github', { tab: 'Your GitHub repo' }]]) {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: tab });
    button.dataset.day = id;
    button.addEventListener('click', () => show(id));
    tabs.append(button);
  }
  for (const [id, { name }] of Object.entries(worlds)) world.add(new Option(name, id));
  // On its pale ground nothing is as bright as a place that needs you.
  world.value = 'circuit';

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    // People paste the whole address.
    const [name] = input.value.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//, '').match(/^[\w.-]+\/[\w.-]+/) ?? [];
    if (!name) return (said.value = 'Write it as owner/name.');
    input.value = name;
    follow(name);
  });
  world.addEventListener('change', () => town?.setWorld(worlds[world.value].world));
  for (const [button, change] of /** @type {const} */ ([[night, () => town?.setMode(on(night) ? 'night' : 'day')], [flat, () => town?.setView(on(flat) ? '2d' : '3d')]])) {
    button.addEventListener('click', () => {
      button.setAttribute('aria-pressed', String(!on(button)));
      change();
    });
  }

  const fall = (/** @type {'day' | 'night'} */ mode) => {
    night.setAttribute('aria-pressed', String(mode === 'night'));
    town?.setMode(mode);
  };
  onHour(fall);
  fall(hour());
  show('agents');
}
