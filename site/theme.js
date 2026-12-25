/** It is night on this page until someone makes it day. The style sheet has the colours, and the towns follow. */

import { $ } from './code.js';

const root = document.documentElement;
/** @type {((mode: 'day' | 'night') => void)[]} */
const followers = [];

/** The hour on the page right now. @returns {'day' | 'night'} */
export const hour = () => (root.dataset.hour === 'day' ? 'day' : 'night');
/** @param {(mode: 'day' | 'night') => void} follow called whenever the hour changes */
export const onHour = (follow) => followers.push(follow);

export function theme() {
  const button = $('.hour');
  const show = () => {
    const other = hour() === 'day' ? 'night' : 'day';
    $('span', button).textContent = other === 'day' ? 'Day' : 'Night';
    button.setAttribute('aria-label', `Make it ${other}`);
    $('meta[name=theme-color]').setAttribute('content', hour() === 'day' ? '#cfe9ee' : '#0b1530');
  };
  button.addEventListener('click', () => {
    root.dataset.hour = hour() === 'day' ? 'night' : 'day';
    try {
      localStorage.setItem('hour', hour());
    } catch {
      // Storage can be switched off. The next visit starts at night again.
    }
    show();
    for (const follow of followers) follow(hour());
  });
  show();
}
