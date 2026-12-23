import { ago, make, write } from './dom.js';

/** @typedef {import('./ledger.js').Place} Place */

/** A panel with every place and everyone at work. It says in words what the town shows. */
export class Details {
  /** @type {Map<string, Entry>} */ #entries = new Map();
  /** @type {string | null} */ #open = null;
  #sinceUpdate = 0;

  /**
   * @param {import('./ledger.js').Ledger} ledger
   * @param {object} town
   * @param {(color: string, index?: number) => string} town.css turns a palette colour into CSS
   * @param {(id: string | null) => void} town.onPick
   * @param {() => void} town.onClose
   */
  constructor(ledger, { css, onPick, onClose }) {
    this.ledger = ledger;
    this.css = css;
    this.onPick = onPick;
    this.summary = make('p');
    this.empty = make('p', { class: 'empty' }, 'Nothing is going on right now.');
    this.list = make('ul');
    this.finished = make('p', { class: 'finished' });
    const close = make('button', { type: 'button', class: 'close', 'aria-label': 'Close details' }, '×');
    close.addEventListener('click', onClose);
    this.element = make('section', { class: 'details', id: 'townlet-details', 'aria-label': 'Details', hidden: true },
      make('header', {}, make('h2', {}, 'Details'), this.summary, close), this.empty, this.list, this.finished);
    this.element.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (!step) return;
      const buttons = [...this.list.querySelectorAll('button')];
      const at = buttons.indexOf(/** @type {HTMLButtonElement} */ (/** @type {ShadowRoot} */ (this.element.getRootNode()).activeElement));
      if (at < 0) return;
      event.preventDefault();
      buttons[Math.min(buttons.length - 1, Math.max(0, at + step))].focus();
    });
  }

  get open() {
    return !this.element.hidden;
  }

  /** @param {boolean} open @param {string | null} [id] the place to unfold */
  toggle(open, id = null) {
    this.element.hidden = !open;
    this.update();
    this.#unfold(open ? id : null);
    if (!open) return;
    const entry = id === null ? undefined : this.#entries.get(id);
    (entry?.button ?? this.list.querySelector('button') ?? this.element.querySelector('button'))?.focus({ preventScroll: true });
    entry?.element.scrollIntoView({ block: 'nearest' });
  }

  /** @param {number} dt */
  tick(dt) {
    this.#sinceUpdate += dt;
    if (this.open && this.#sinceUpdate > 1) this.update();
  }

  /** Shows the places as they are now. */
  update() {
    this.#sinceUpdate = 0;
    if (!this.open) return;
    const places = [...this.ledger.places.values()].sort((a, b) => b.rule.urgency - a.rule.urgency || a.since - b.since);
    const crew = places.reduce((sum, place) => sum + place.crew.filter((member) => member.awake).length, 0);
    write(this.summary, `${count(places.length, 'place')}, ${crew} at work, ${this.ledger.done} done`);
    this.empty.hidden = places.length > 0;
    this.finished.hidden = !this.ledger.keepsakes.length;
    write(this.finished, `Finished lately: ${this.ledger.keepsakes.map(({ name }) => name).join(', ')}`);
    for (const [id, entry] of this.#entries) {
      if (this.ledger.places.has(id)) continue;
      entry.element.remove();
      this.#entries.delete(id);
      if (this.#open === id) this.#unfold(null);
    }
    places.forEach((place, i) => {
      let entry = this.#entries.get(place.id);
      if (!entry) {
        entry = new Entry(() => this.#unfold(this.#open === place.id ? null : place.id));
        this.#entries.set(place.id, entry);
      }
      entry.show(place, this.css, this.ledger.clock());
      if (this.list.children[i] !== entry.element) {
        const held = entry.element.contains(/** @type {ShadowRoot} */ (this.element.getRootNode()).activeElement);
        this.list.insertBefore(entry.element, this.list.children[i] ?? null);
        if (held) entry.button.focus({ preventScroll: true });
      }
    });
  }

  /** @param {string | null} id */
  #unfold(id) {
    if (id === this.#open) return;
    if (this.#open !== null) this.#entries.get(this.#open)?.unfold(false);
    this.#open = id;
    if (id !== null) this.#entries.get(id)?.unfold(true);
    this.onPick(id);
  }
}

const count = (/** @type {number} */ n, /** @type {string} */ word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** One place in the list. */
class Entry {
  /** @param {() => void} onClick */
  constructor(onClick) {
    this.name = make('b');
    this.state = make('span');
    this.bar = make('i', { class: 'bar' });
    this.button = make('button', { type: 'button', 'aria-expanded': 'false' }, this.name, this.state, this.bar);
    this.button.addEventListener('click', onClick);
    this.note = make('p');
    this.link = make('a', { target: '_blank', rel: 'noopener' }, 'Open');
    this.crew = make('ul', { 'aria-label': 'Crew' });
    this.facts = make('dl');
    this.more = make('div', { hidden: true }, this.note, this.crew, this.facts, this.link);
    this.element = make('li', {}, this.button, this.more);
  }

  /** @param {boolean} open */
  unfold(open) {
    this.more.hidden = !open;
    this.button.setAttribute('aria-expanded', String(open));
  }

  /** @param {Place} place @param {(color: string, index?: number) => string} css @param {number} now */
  show(place, css, now) {
    const { name, rule, note, crew, facts, link, progress, since } = place;
    write(this.name, name);
    write(this.state, `${rule.label} · ${ago(now - since)}`);
    this.element.style.setProperty('--tone', css(rule.color));
    this.element.style.setProperty('--progress', String(progress ?? 0));
    this.bar.hidden = progress === undefined || rule.keeps;
    write(this.note, note);
    this.note.hidden = !note;
    this.link.hidden = !link;
    if (link && this.link.getAttribute('href') !== link) this.link.href = link;
    fill(this.crew, crew, (member, i) => {
      const dot = make('u');
      dot.style.background = css('crew', i);
      const about = [member.role, member.note ?? (member.awake ? '' : 'resting')].filter(Boolean).join(' · ');
      return make('li', { class: member.awake ? '' : 'asleep' }, dot, make('span', {}, member.name), make('small', {}, about));
    });
    fill(this.facts, facts, ([fact, value]) => make('div', {}, make('dt', {}, fact), make('dd', {}, value)));
  }
}

/** Fills a list again, but only when its content is new. @template T @param {HTMLElement} list @param {T[]} items @param {(item: T, i: number) => HTMLElement} draw */
function fill(list, items, draw) {
  const content = JSON.stringify(items);
  if (list.dataset.content === content) return;
  list.dataset.content = content;
  list.replaceChildren(...items.map(draw));
  list.hidden = !items.length;
}
