/** The town behind the headline. Now and then somebody there needs an answer, and the visitor can give it. */

import { createTown } from '../src/town.js';
import { cove } from '../src/worlds/cove.js';
import { $ } from './code.js';
import { hour, onHour } from './theme.js';

/** Plots are given out in this order. The first lies behind the words and the third behind the card, so nobody there asks anything. */
const places = [
  { id: 'audit', name: 'Audit log', state: 'done', progress: 1, crew: ['Uma'] },
  { id: 'search', name: 'Search ranking', state: 'reviewing', progress: 0.9, crew: ['Kit', 'Ivy'] },
  { id: 'export', name: 'CSV export', state: 'ready', progress: 1, crew: ['Bo', 'Remy'] },
  { id: 'limits', name: 'Rate limiter', state: 'working', progress: 0.7, crew: ['Max', 'Noor', 'Sol'] },
  { id: 'emails', name: 'Invoice email', state: 'working', progress: 0.45, crew: ['Theo', 'Pia'] },
  { id: 'postgres', name: 'Upgrade Postgres', state: 'waiting', progress: 0.6, crew: ['Ada', 'Lin'] },
];
/** They take turns. */
const questions = [
  { id: 'postgres', asks: 'Is ten minutes of downtime OK?', answers: ['Yes, tonight', 'Find another way'] },
  { id: 'limits', asks: 'Limit by user or by API key?', answers: ['By user', 'By API key'] },
  { id: 'emails', asks: 'Can this go out on a Friday?', answers: ['Send it', 'Wait for Monday'] },
];
/** Seconds of peace after an answer. */
const PEACE = 6;

/** @param {HTMLElement} section */
export function hero(section) {
  // Without WebGL there is a picture of the town, and nobody in it to answer.
  if (!document.createElement('canvas').getContext('webgl2')) return section.classList.add('flat');
  const town = createTown($('.scene > div', section), { world: cove, mode: hour(), board: false, title: 'Old Town' });
  town.set(places);
  onHour(town.setMode);

  const card = $('.ask', section);
  const [name, asks, answers] = ['b', 'p', 'div'].map((what) => $(what, card));
  let turn = 0;
  const ask = () => {
    const { id, asks: question, answers: choices } = questions[turn];
    document.documentElement.classList.add('needed');
    card.dataset.state = 'waiting';
    name.textContent = `${places.find((place) => place.id === id)?.name} needs you`;
    asks.textContent = question;
    answers.replaceChildren(...choices.map((choice) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: choice });
      button.addEventListener('click', () => answer(id, choice));
      return button;
    }));
  };
  const answer = (/** @type {string} */ id, /** @type {string} */ choice) => {
    document.documentElement.classList.remove('needed');
    card.dataset.state = 'working';
    town.apply({ type: 'place', id, state: 'working', note: choice });
    name.textContent = 'The fire is out';
    asks.textContent = `“${choice}.” The crew is back at work.`;
    answers.replaceChildren();
    card.focus({ preventScroll: true });
    setTimeout(() => {
      // Whoever got an answer has it reviewed by the time the next one asks.
      town.apply({ type: 'place', id, state: 'reviewing' });
      turn = (turn + 1) % questions.length;
      town.apply({ type: 'place', id: questions[turn].id, state: 'waiting', note: questions[turn].asks });
      ask();
    }, PEACE * 1000);
  };
  ask();
  card.hidden = false;
}
