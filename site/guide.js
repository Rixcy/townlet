/** How to build one: a drawing that says what every line stands for, and a real town that does what the code beside it says. */

import { readMessages } from '../src/messages.js';
import { simulate } from '../src/simulator.js';
import { createTown } from '../src/town.js';
import { colour, copy, written } from './code.js';

/** @typedef {import('./show.js').Scene} Scene */

/** Where in the drawing each line of the code can be found: across and towards the viewer from the middle of the plot, and up. From the roof down to the ground, like the lines themselves, so no two leaders cross. @type {Record<string, [number, number, number]>} */
const spots = {
  letter: [-2.6, -1.6, 9.4],
  works: [-3.9, 1, 7.1],
  floors: [-0.3, 0.4, 2.5],
  crew: [-0.6, 2.6, 0.7],
  plot: [-3.4, 3.6, 0],
};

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

const svg = (/** @type {string} */ name) => document.createElementNS('http://www.w3.org/2000/svg', name);

/** @param {HTMLElement} section @param {SVGElement} wires */
export function guide(section, wires) {
  for (const code of section.querySelectorAll('.sheet code > span, .sheet code:not(:has(> span))')) colour(code);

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

  // ── The drawing
  const lines = [...section.querySelectorAll('[data-part]')].map((line) => {
    const leader = svg('g');
    // A leader is as dark as the paper around itself, so it can be told from the lines it crosses.
    const paths = [svg('path'), svg('path')];
    for (const path of paths) path.setAttribute('pathLength', '1');
    const end = svg('circle');
    end.setAttribute('r', '7');
    // On a narrow screen there is no room for lines, so there they have a number.
    const number = svg('text');
    number.textContent = line.getAttribute('data-number');
    leader.setAttribute('class', 'leader');
    leader.append(...paths, end, number);
    wires.append(leader);
    return { line, leader, paths, end, number, spot: spots[/** @type {HTMLElement} */ (line).dataset.part ?? ''] };
  });

  /** Joins every line of the code to what it stands for. @param {Scene | undefined} scene @param {string} id @param {number} drawn how much of it is there, from 0 to 1 */
  const join = (scene, id, drawn) => {
    lines.forEach(({ line, leader, paths, end, number, spot: [across, near, up] }, i) => {
      const own = scene ? Math.min(1, Math.max(0, drawn * 2.4 - i * 0.28)) : 0;
      leader.style.visibility = own ? 'visible' : 'hidden';
      if (!own || !scene) return;
      const { right, top, height } = line.getBoundingClientRect();
      const [x, y] = scene.toScreen(id, across, near, up);
      const [from, level] = [right + 10, top + height / 2];
      // Straight out of the code first, then at an angle to the spot, the way it is done on a plan.
      for (const path of paths) {
        path.setAttribute('d', `M${from} ${level}H${Math.max(from + 12, Math.min(x - 24, x - Math.abs(y - level) * 0.7))}L${x} ${y}`);
        path.style.strokeDasharray = `${own} 1`;
      }
      end.setAttribute('cx', String(x));
      end.setAttribute('cy', String(y));
      number.setAttribute('x', String(x));
      number.setAttribute('y', String(y));
      leader.classList.toggle('there', own === 1);
    });
  };

  // ── The real thing
  /** @type {ReturnType<typeof createTown> | undefined} */
  let town;
  /** @type {(() => void) | undefined} */
  let stop;
  let step = '';
  const go = (/** @type {string} */ next) => {
    if (next === step) return;
    step = next;
    stop?.();
    stop = undefined;
    town ??= createTown('#town', { mode: 'day', title: 'Old Town' });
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

  return { join };
}
