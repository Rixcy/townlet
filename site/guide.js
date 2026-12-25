/** How to set it up: a real town that does what the code beside it says. */

import { readMessages } from '../src/messages.js';
import { simulate } from '../src/simulator.js';
import { createTown } from '../src/town.js';
import { colour, copy, written } from './code.js';
import { hour, onHour } from './theme.js';

/** One message of every kind, for the town that `town.set` made. */
const kinds = {
  place: { type: 'place', id: 'login', state: 'working', note: 'On it' },
  gone: { type: 'gone', id: 'api', state: 'done' },
  stat: { type: 'stat', id: 'cost', label: 'Cost', value: 41.5, format: 'USD' },
  news: { type: 'news', text: 'Version 4.2 is out' },
  town: { type: 'town', places: [{ id: 'search', name: 'Search', state: 'reviewing', crew: ['Sol', 'Kit'] }, { id: 'api', name: 'Checkout API', state: 'ready', crew: ['Ada'] }] },
};

const people = [
  { id: 'api', name: 'Checkout API', state: 'working', progress: 0.6, crew: ['Ada', 'Lin', 'Max'] },
  { id: 'login', name: 'Login page', state: 'waiting', note: 'Which plan should this use?', crew: ['Noor'] },
];

/** @param {HTMLElement} section */
export function guide(section) {
  for (const code of section.querySelectorAll('.sheet code')) colour(code);

  for (const code of section.querySelectorAll('[data-copy]')) {
    const text = code.textContent ?? '';
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'copy', textContent: 'Copy' });
    button.setAttribute('aria-label', `Copy: ${text.split('\n')[0]}`);
    button.addEventListener('click', async () => {
      button.textContent = (await copy(text)) ? 'Copied' : 'Press Ctrl+C';
      setTimeout(() => (button.textContent = 'Copy'), 1800);
    });
    code.after(button);
  }

  /** @type {ReturnType<typeof createTown> | undefined} */
  let town;
  onHour((mode) => town?.setMode(mode));
  /** @type {(() => void) | undefined} */
  let stop;
  let step = '';
  const go = (/** @type {string} */ next) => {
    if (next === step) return;
    step = next;
    stop?.();
    stop = undefined;
    town ??= createTown('#town', { mode: hour() });
    if (step === 'connect') stop = simulate(town, { size: 9, speed: 1.4 });
    else town.set(step === 'page' ? [] : people);
  };
  // The step just below the middle of the screen is the one that runs.
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) go(/** @type {HTMLElement} */ (target).dataset.step ?? '');
  }, { rootMargin: '-62% 0px -37% 0px' });
  for (const element of section.querySelectorAll('[data-step]')) watch.observe(element);
  // The frame is never empty. Whoever skipped the steps and comes back up finds the last one running.
  const [frame, end] = ['.running figure', '[data-step=connect]'].map((what) => /** @type {Element} */ (section.querySelector(what)));
  new IntersectionObserver(([{ isIntersecting }]) => {
    if (isIntersecting && !step) go(end.getBoundingClientRect().top < innerHeight ? 'connect' : 'page');
  }).observe(frame);

  const form = /** @type {HTMLFormElement} */ (section.querySelector('.console'));
  const [area, said, choices] = [form.querySelector('textarea'), form.querySelector('output'), form.querySelector('[role=group]')];
  const choose = (/** @type {string} */ kind) => {
    if (area) area.value = kind === 'town' ? JSON.stringify(kinds.town, null, 1).replaceAll(/\n\s{3,}/g, ' ').replaceAll(/\n\s\s\}/g, ' }') : written(kinds[kind]);
    if (said) said.value = '';
    for (const button of choices?.children ?? []) button.setAttribute('aria-pressed', String(button.textContent === kind));
  };
  for (const kind of Object.keys(kinds)) {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: kind });
    button.addEventListener('click', () => choose(kind));
    choices?.append(button);
  }
  choose('place');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    go('apply');
    const { messages, problems } = readMessages(area?.value ?? '');
    if (messages.length) town?.apply(area?.value ?? '');
    if (said) said.value = problems.length ? `Townlet skips this: ${problems[0]}.` : 'Sent. Have a look.';
  });
}
