import { make, write } from './dom.js';

/**
 * @typedef {object} LabelText
 * @property {string} name
 * @property {string} state what stands under the name
 * @property {string} color a CSS colour for the state
 * @property {number} urgency higher keeps its spot when two labels overlap
 * @property {string[]} [crew] a dot for everyone at work, in their colour
 * @property {boolean} [quiet] drawn fainter
 */

/** From this urgency on a label is filled with its colour and always readable. */
export const LOUD = 7;
/** Below this many pixels for a plot, calm labels only show a name. The town itself shows the rest. */
const SMALL = 215;
/** Below this many there is only room for the loud ones. */
const TINY = 62;

/**
 * The names under the plots. They are ordinary HTML, so they stay sharp at any size. Everything they
 * say is in the details as well, which is where the keyboard and screen readers find it.
 */
export class Labels {
  /** @type {Map<string, { element: HTMLElement, parts: HTMLElement[], text: LabelText, said: string, spot: [number, number] | undefined, size: [number, number], shown: boolean }>} */
  #labels = new Map();
  #sinceTidy = 1;

  /** @param {(id: string) => void} onPick */
  constructor(onPick) {
    this.element = make('div', { class: 'labels', 'aria-hidden': true });
    this.element.addEventListener('click', (event) => {
      const id = /** @type {HTMLElement} */ (event.target).closest('[data-id]')?.getAttribute('data-id');
      if (id) onPick(id);
    });
  }

  /** @param {string} id @param {LabelText} text */
  show(id, text) {
    let label = this.#labels.get(id);
    if (!label) {
      const parts = [make('b'), make('span'), make('i')];
      const element = make('div', { class: 'label hidden', 'data-id': id }, parts[0], make('p', {}, parts[1], parts[2]));
      this.element.append(element);
      label = { element, parts, text, said: '', spot: undefined, size: [0, 0], shown: false };
      this.#labels.set(id, label);
    }
    const { element, parts } = label;
    const said = JSON.stringify(text);
    if (said === label.said) return;
    Object.assign(label, { text, said });
    write(parts[0], text.name);
    write(parts[1], text.state);
    parts[2].replaceChildren(...(text.crew ?? []).slice(0, 8).map((color) => {
      const dot = make('u');
      dot.style.background = color;
      return dot;
    }));
    element.style.setProperty('--tone', text.color);
    element.classList.toggle('loud', text.urgency >= LOUD);
    element.classList.toggle('quiet', text.quiet ?? false);
    element.classList.toggle('title', id === '');
    label.size = [0, 0];
    this.#sinceTidy = 1;
  }

  /** @param {string} id */
  hide(id) {
    this.#labels.get(id)?.element.remove();
    this.#labels.delete(id);
  }

  /** @param {string | null} id */
  pick(id) {
    for (const [other, { element }] of this.#labels) element.classList.toggle('picked', other === id);
    this.#sinceTidy = 1;
  }

  /**
   * Puts every label where its plot is.
   * @param {(id: string) => [number, number] | undefined} find
   * @param {{ room: number, width: number }} view how wide a plot and the whole picture are, in pixels
   * @param {number} dt
   */
  place(find, { room, width }, dt) {
    this.element.style.setProperty('--room', `${Math.round(room)}px`);
    this.element.classList.toggle('small', room < SMALL);
    for (const [id, label] of this.#labels) {
      const spot = (label.spot = find(id));
      if (!spot) continue;
      // The names of plots at the edge stay readable for as long as half the plot is in view.
      const half = label.size[0] / 2 + 4;
      if (spot[0] > -half && spot[0] < width + half) spot[0] = Math.max(half, Math.min(width - half, spot[0]));
      label.element.style.transform = `translate(${spot[0].toFixed(1)}px, ${spot[1].toFixed(1)}px) translate(-50%, 0)`;
    }
    this.#sinceTidy += dt;
    if (this.#sinceTidy > 0.4) this.#tidy(room);
  }

  /** Hides labels that would cover a more urgent one. @param {number} room */
  #tidy(room) {
    this.#sinceTidy = 0;
    const labels = [...this.#labels.values()];
    for (const label of labels) if (!label.size[0]) label.size = [label.element.offsetWidth, label.element.offsetHeight];
    const apart = (/** @type {number} */ axis, a, b, slack) => Math.abs(a.spot[axis] - b.spot[axis]) > (a.size[axis] + b.size[axis]) / 2 - slack;
    // One that is already there wins from an equal, so nothing flickers while the view drifts.
    const rank = ({ text, shown, element }) => text.urgency + (shown ? 0.5 : 0) + (element.classList.contains('picked') ? 100 : 0);
    /** @type {typeof labels} */
    const kept = [];
    for (const label of labels.sort((a, b) => rank(b) - rank(a))) {
      const slack = label.shown ? 6 : 0;
      const wanted = room > TINY || label.text.urgency >= LOUD || label.element.classList.contains('picked');
      label.shown = wanted && label.spot !== undefined && kept.every((other) => apart(0, label, other, slack) || apart(1, label, other, slack));
      if (label.shown) kept.push(label);
      label.element.classList.toggle('hidden', !label.shown);
    }
  }
}
