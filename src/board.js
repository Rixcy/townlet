import { ago, format, make, write } from './dom.js';

/** @typedef {import('./ledger.js').Ledger} Ledger */
/** @typedef {import('./ledger.js').Stat} Stat */

const SPEED = 46;
const SPACE = 44;
const SVG = 'http://www.w3.org/2000/svg';

/** The numbers under the town: figures that roll, their history, bars, and a ticker. */
export class Board {
  /** @type {Map<string, Cell>} */ #cells = new Map();
  /** @type {Ticker} */ #ticker;

  /**
   * @param {Ledger} ledger @param {(color: string) => string} css turns a palette colour into CSS
   * @param {HTMLElement[]} buttons go after the ticker
   */
  constructor(ledger, css, buttons) {
    this.ledger = ledger;
    this.figures = make('div', { class: 'figures' });
    this.#ticker = new Ticker(ledger, css);
    this.element = make('div', { class: 'board' }, this.figures, make('div', { class: 'strip' }, this.#ticker.element, ...buttons));
  }

  /** Shows the numbers as they are now. */
  update() {
    const stats = this.ledger.stats.size ? [...this.ledger.stats.values()] : this.#own();
    const wanted = new Set(stats.map((stat) => `${Array.isArray(stat.value) ? 'bars' : 'figure'} ${stat.id}`));
    for (const [key, cell] of this.#cells) {
      if (wanted.has(key)) continue;
      cell.element.remove();
      this.#cells.delete(key);
    }
    for (const stat of stats) {
      const key = `${Array.isArray(stat.value) ? 'bars' : 'figure'} ${stat.id}`;
      let cell = this.#cells.get(key);
      if (!cell) {
        cell = Array.isArray(stat.value) ? new Bars() : new Figure();
        this.#cells.set(key, cell);
        this.figures.append(cell.element);
      }
      cell.show(stat);
    }
  }

  /** Takes away every number, and the news that is still passing by. */
  clear() {
    this.#cells.clear();
    this.figures.replaceChildren();
    this.#ticker.clear();
  }

  /** @param {number} dt */
  tick(dt) {
    this.#ticker.tick(dt);
  }

  /** @param {boolean} still */
  setStill(still) {
    this.#ticker.setStill(still);
  }

  /** Stops with the town, and goes on with it. @param {boolean} running */
  setRunning(running) {
    this.#ticker.setRunning(running);
  }

  /** What the board shows when nobody sends it any numbers. @returns {Stat[]} */
  #own() {
    const places = [...this.ledger.places.values()];
    const stat = (id, label, value) => ({ id, label, value, format: 'number', history: [] });
    return [
      stat('places', 'Places', places.length),
      stat('crew', 'At work', places.reduce((sum, { crew }) => sum + crew.filter((member) => member.awake).length, 0)),
      stat('waiting', 'Waiting', places.filter(({ rule }) => rule.crew === 'wait').length),
      stat('done', 'Done', this.ledger.done),
    ];
  }
}

/** @typedef {{ element: HTMLElement, show: (stat: Stat) => void }} Cell */

/** One number, how it changed, and where it came from. */
class Figure {
  #shown = '';

  constructor() {
    this.label = make('h3');
    this.digits = make('strong', { role: 'img' });
    this.change = make('em');
    this.line = document.createElementNS(SVG, 'svg');
    this.line.setAttribute('viewBox', '0 0 100 40');
    this.line.setAttribute('preserveAspectRatio', 'none');
    this.line.setAttribute('aria-hidden', 'true');
    this.area = this.line.appendChild(document.createElementNS(SVG, 'path'));
    this.area.setAttribute('class', 'area');
    this.path = this.line.appendChild(document.createElementNS(SVG, 'path'));
    this.head = make('u');
    this.chart = make('div', { class: 'chart' }, this.line, this.head);
    this.element = make('div', { class: 'figure' }, make('div', {}, this.label, make('p', {}, this.digits, this.change)), this.chart);
  }

  /** @param {Stat} stat */
  show({ label, value, format: how, history }) {
    write(this.label, label);
    this.#roll(format(/** @type {number | string} */ (value), how));
    const last = history[history.length - 1];
    const change = history.length > 1 ? last - history[0] : 0;
    const share = history[0] ? change / Math.abs(history[0]) : 0;
    const small = Math.abs(share) < 0.0005;
    write(this.change, !change || small ? '' : `${change > 0 ? '▲' : '▼'} ${format(Math.abs(change), how === 'number' || how === 'compact' ? 'compact' : how)}`);
    this.change.className = change > 0 ? 'up' : 'down';
    this.element.classList.toggle('charted', history.length > 2);
    if (history.length > 2) this.#draw(history);
  }

  /** Digits turn to their new value like an old counter. @param {string} text */
  #roll(text) {
    if (text === this.#shown) return;
    this.digits.setAttribute('aria-label', text);
    // From the right, so the units stay the units when a number grows longer.
    const old = [...this.digits.children].reverse();
    const next = [...text].reverse().map((sign, i) => {
      const digit = sign >= '0' && sign <= '9';
      const same = old[i];
      const kept = same && same.classList.contains('digit') === digit;
      const element = /** @type {HTMLElement} */ (kept ? same : make('span', { class: digit ? 'digit' : 'sign' }, digit ? make('span', {}, '0123456789') : ''));
      if (digit) element.style.setProperty('--n', sign);
      else write(element, sign);
      return element;
    });
    this.digits.replaceChildren(...next.reverse());
    this.#shown = text;
  }

  /** @param {number[]} history */
  #draw(history) {
    const [low, high] = [Math.min(...history), Math.max(...history)];
    const y = (/** @type {number} */ v) => 37 - ((v - low) / (high - low || 1)) * 33;
    const points = history.map((v, i) => `${((i / (history.length - 1)) * 100).toFixed(2)},${y(v).toFixed(2)}`);
    this.path.setAttribute('d', `M${points.join('L')}`);
    this.area.setAttribute('d', `M0,40L${points.join('L')}L100,40Z`);
    this.head.style.top = `${(y(history[history.length - 1]) / 40) * 100}%`;
  }
}

/** Several named numbers as bars, the largest first. */
class Bars {
  /** @type {Map<string, HTMLElement>} */ #rows = new Map();

  constructor() {
    this.label = make('h3');
    this.list = make('ol');
    this.element = make('div', { class: 'bars' }, this.label, this.list);
  }

  /** @param {Stat} stat */
  show({ label, value }) {
    write(this.label, label);
    const rows = [.../** @type {[string, number][]} */ (value)].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = /** @type {[string, number][]} */ (value).reduce((sum, [, amount]) => sum + amount, 0) || 1;
    for (const [name, row] of this.#rows) {
      if (rows.some(([other]) => other === name)) continue;
      row.remove();
      this.#rows.delete(name);
    }
    rows.forEach(([name, amount], i) => {
      let row = this.#rows.get(name);
      if (!row) {
        row = make('li', {}, make('span', {}, name), make('i'), make('b'));
        this.#rows.set(name, row);
      }
      row.style.setProperty('--share', String(amount / (rows[0][1] || 1)));
      write(row.children[2], format(Math.round((amount / total) * 100) / 100, 'percent'));
      if (this.list.children[i] !== row) this.list.insertBefore(row, this.list.children[i] ?? null);
    });
  }
}

/** A line of news that never ends. What just happened goes first; after that it reads out how things stand. */
class Ticker {
  /** @type {Set<{ element: HTMLElement, run: Animation }>} */ #items = new Set();
  /** @type {Set<import('./ledger.js').News>} */ #told = new Set();
  #wait = 0;
  #turn = 0;
  #room = 0;
  #still = false;

  /** @param {Ledger} ledger @param {(color: string) => string} css */
  constructor(ledger, css) {
    this.ledger = ledger;
    this.css = css;
    this.element = make('div', { class: 'ticker', 'aria-hidden': true });
  }

  /** @param {number} dt */
  tick(dt) {
    this.#wait -= dt;
    if (this.#wait > 0) return;
    this.#wait = 0.5;
    if (this.#still) {
      const line = this.#next();
      if (!line) return;
      this.element.replaceChildren(this.#write(line));
      this.#wait = 6;
      return;
    }
    const room = this.element.clientWidth;
    if (room !== this.#room) this.clear();
    this.#room = room;
    // An empty strip fills up from the left, so there is something to read from the start.
    const lines = this.#items.size ? 1 : Math.max(1, this.ledger.places.size);
    let at = this.#items.size ? room : SPACE / 2;
    for (let i = 0; i < lines && at <= room; i++) {
      const line = this.#next();
      if (!line) return;
      at += this.#run(this.#write(line), at) + SPACE;
    }
    this.#wait = Math.max(0, at - room) / SPEED;
  }

  /** @param {{ place?: string, text: string, color: string }} line */
  #write({ place = '', text, color }) {
    const element = make('div', {}, make('b', {}, place), make('span', {}, text));
    element.style.setProperty('--tone', this.css(color));
    return element;
  }

  /** Sends a line on its way. @param {HTMLElement} element @param {number} from @returns {number} how wide it is */
  #run(element, from) {
    this.element.append(element);
    const width = element.offsetWidth;
    const run = element.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${-width}px)` }], { duration: ((from + width) / SPEED) * 1000, fill: 'both' });
    const item = { element, run };
    this.#items.add(item);
    run.onfinish = () => {
      element.remove();
      this.#items.delete(item);
    };
    return width;
  }

  /** @param {boolean} still */
  setStill(still) {
    if (still === this.#still) return;
    this.#still = still;
    this.clear();
  }

  clear() {
    for (const { run } of this.#items) run.cancel();
    this.#items.clear();
    this.element.replaceChildren();
    this.#wait = 0;
  }

  /** @param {boolean} running */
  setRunning(running) {
    for (const { run } of this.#items) running ? run.play() : run.pause();
  }

  #next() {
    const { news, places, clock } = this.ledger;
    const fresh = news.find((line) => !this.#told.has(line));
    if (fresh) {
      this.#told.add(fresh);
      if (this.#told.size > 80) this.#told = new Set(news);
      return fresh;
    }
    const all = [...places.values()].sort((a, b) => b.rule.urgency - a.rule.urgency);
    if (!all.length) return null;
    const place = all[this.#turn++ % all.length];
    const waited = place.rule.crew === 'wait' ? ` · ${ago(clock() - place.since)}` : '';
    return { place: place.name, text: `${place.rule.label.toLowerCase()}${place.note ? ` · ${place.note}` : waited}`, color: place.rule.color };
  }
}
