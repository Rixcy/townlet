import { Clearers } from './clearers.js';
import { Crew } from './crew.js';
import { Queue } from './queue.js';
import { Roamers } from './roamers.js';
import { Scenery } from './scenery.js';

/** @typedef {import('./layout.js').Cell} Cell */
/** @typedef {import('./ledger.js').Place} Place */
/** @typedef {import('./queue.js').Scene} Scene */

/** New land comes up from this deep. */
const DEEP = 3.4;
const RISE = 1.7;

/**
 * One plot, and what it shows right now. That can be a moment behind what is true.
 * @typedef {object} Plot
 * @property {Cell} cell
 * @property {Scenery} scenery
 * @property {Place | null} place
 * @property {boolean} closing
 * @property {number} depth how far it still has to rise
 */

/**
 * Turns what happened into short scenes. Changes play one at a time. Clearing is slower work, so the
 * clearing crew has a line of its own and goes from site to site in the background.
 */
export class Director {
  /** @type {Map<number, Plot>} */ plots = new Map();
  /** Where the bridge of each plot leads, as it is drawn. @type {Map<number, Cell | undefined>} */ #bridges = new Map();
  /** @type {{ id: string }[]} */ #keepsakes = [];

  /**
   * @param {object} town
   * @param {import('./stage.js').Stage} town.stage
   * @param {import('./architect.js').Architect} town.architect
   * @param {import('./figures.js').Figures} town.figures
   * @param {import('./bits.js').Bits} town.bits
   * @param {import('./layout.js').Layout} town.layout
   * @param {import('./ledger.js').Ledger} town.ledger
   * @param {import('./viewer.js').Viewer} town.viewer
   * @param {() => void} town.onLand called when the town reaches further than before
   * @param {() => void} town.onDraw called when a plot looks different, or belongs to someone else
   */
  constructor(town) {
    this.town = town;
    this.crew = new Crew(town.figures, town.stage.palette);
    this.clearers = new Clearers(town);
    this.roamers = new Roamers(town);
    this.changes = new Queue({
      play: (id) => this.#play(id),
      settle: (id) => this.#settle(id, 0.8),
    });
    this.clearing = new Queue({
      play: (id) => this.#clear(id),
      settle: (id) => this.#clearAtOnce(id, 0.8),
    });
  }

  /**
   * Draws a little of everything a scene is made of, before anyone looks. Building a shader takes a
   * moment, and that moment should not come in the middle of the first scene.
   */
  rehearse() {
    const { stage, architect, figures } = this.town;
    const rehearsal = new Scenery(stage);
    rehearsal.show(architect.sketch((kit) => kit.box('wall', [1, 1, 1]).shade([1, 1]).light('light', 1, [0, 1, 0], { halo: 1 })), { seconds: 1 });
    stage.scene.add(rehearsal.group);
    const figure = figures.add('clearer');
    figures.update();
    stage.render(0);
    stage.check();
    figures.remove(figure);
    rehearsal.dispose();
  }

  /**
   * Shows everything the way it is for the first time, bit by bit. Every plot has its place after
   * the first step, so whatever happens in the meantime finds it.
   * @returns {Generator<void, void>}
   */
  *build() {
    const { stage, layout, ledger, onLand } = this.town;
    this.#keepsakes = ledger.keepsakes;
    for (const id of ledger.places.keys()) layout.take(id);
    const land = layout.land();
    for (const cell of land) this.#addPlot(cell, 0);
    for (const place of ledger.places.values()) {
      const plot = this.plotOf(place.id);
      if (!plot) continue;
      plot.place = place;
      this.crew.show(place, plot.cell, true);
    }
    onLand();
    yield;
    for (let i = 0; i < land.length; i += 6) {
      stage.around.addLand(land.slice(i, i + 6), layout.shape.outline);
      yield;
    }
    for (const plot of this.plots.values()) {
      if (this.#bridges.has(plot.cell.index)) continue;
      this.#draw(plot, 0);
      stage.send(plot.scenery.group);
      yield;
    }
  }

  /** The plot where a place stands, while it can be seen. @param {string} id */
  plotOf(id) {
    const index = this.town.layout.plotOf(id);
    return index === undefined ? undefined : this.plots.get(index);
  }

  /** Something about a place changed. @param {string} id @param {boolean} settled it is old news, so show it as if it had always been so */
  changed(id, settled) {
    if (settled) this.#settle(id, 0);
    else this.changes.add(id, this.town.ledger.places.get(id)?.rule.urgency ?? 0);
  }

  /** Shows everything the way it is, with no scenes. */
  settleAll() {
    this.changes.flush();
    this.clearing.flush();
    this.#layLand(0);
    this.#fillMiddle(0);
    for (const id of this.town.ledger.places.keys()) this.#settle(id, 0);
  }

  /** Gives every plot back to the trees at once, for a ledger that was cleared. The land stays. */
  clear() {
    this.settleAll();
    for (const { place } of this.plots.values()) if (place) this.#clearAtOnce(place.id, 0);
    this.crew.clear();
    // Scenes that were cut short may have called the wagon, or thrown some dust and confetti.
    this.clearers.clear();
    this.town.bits.clear();
  }

  /** @param {number} dt @param {number} now @param {boolean} still finishes what is under way, but nobody travels */
  tick(dt, now, still) {
    const pace = this.changes.pace;
    const travel = still ? 0 : dt;
    this.changes.tick(dt * pace);
    this.clearing.tick(dt);
    if (!this.clearing.busy && !this.clearing.length) this.clearers.leave();
    // Something can finish and be gone before anyone saw it. It still gets its spot in the middle.
    if (!this.changes.busy && !this.changes.length) this.#fillMiddle(1.4);
    this.clearers.tick(travel, now);
    this.roamers.tick(travel, now);
    this.town.bits.tick(travel);
    this.crew.tick(dt, now);
    for (const plot of this.plots.values()) {
      plot.scenery.tick(dt * pace, now);
      if (!plot.depth) continue;
      plot.depth = Math.max(0, plot.depth - dt / RISE);
      plot.scenery.group.position.y = -DEEP * plot.depth * plot.depth;
    }
  }

  dispose() {
    this.clearers.dispose();
    this.roamers.dispose();
    for (const { scenery } of this.plots.values()) scenery.dispose();
    this.plots.clear();
  }

  // ── Scenes ───────────────────────────────────────────────────────────────────────────────────

  /** @param {string} id @returns {Scene | null} */
  #play(id) {
    const { ledger } = this.town;
    const place = ledger.places.get(id);
    const plot = this.plotOf(id);
    if (!place) return plot?.place ? this.#close(plot) : null;
    if (!plot || plot.closing || plot.place?.id !== id) return this.#arrive(place);
    return this.#change(plot, place);
  }

  /** Someone starts something new: a plot is made ready and the first tents go up. @param {Place} place @returns {Scene} */
  *#arrive(place) {
    const { layout, viewer, bits } = this.town;
    // Coming back to a plot that is still being cleared is fine, the old hall just makes way.
    const index = layout.take(place.id);
    if (index === undefined) return;
    if (this.#layLand(RISE)) yield 1.5;
    const plot = /** @type {Plot} */ (this.plots.get(index));
    viewer.glance(plot.cell);
    bits.dust(plot.cell.x - 0.8, plot.cell.z - 0.8, 14, 1.8);
    Object.assign(plot, { place, closing: false });
    this.#draw(plot, 2);
    this.#bridge(1.2);
    yield 1.3;
    this.crew.show(place, plot.cell);
    yield 0.8;
  }

  /** Something moved on: a new floor, a tower, a fire, or someone who joined. @param {Plot} plot @param {Place} place @returns {Scene} */
  *#change(plot, place) {
    const { viewer, bits, stage } = this.town;
    const before = plot.place;
    const turned = before?.state !== place.state;
    plot.place = place;
    if (turned) viewer.glance(plot.cell);
    if (turned || before?.level !== place.level) bits.dust(plot.cell.x - 0.8, plot.cell.z - 0.8, 10, 2.1);
    const seconds = turned ? 1.7 : before?.level !== place.level ? 1.5 : 0.9;
    this.#draw(plot, seconds, { tumble: turned && place.rule.shows.includes('ruin') });
    this.crew.show(place, plot.cell);
    yield seconds * 0.7;
    if (turned && place.rule.keeps) {
      for (const wait of [0.5, 0.45, 0.6]) {
        bits.celebrate(plot.cell.x + Math.random() * 2 - 1.4, plot.cell.z + Math.random() * 2 - 1.4, stage.night > 0.5);
        yield wait;
      }
      this.#fillMiddle(1.4);
      yield 0.9;
    }
  }

  /** A place is gone. The lights go out, the crew leaves, and the clearing crew is called. @param {Plot} plot @returns {Scene} */
  *#close(plot) {
    const place = /** @type {Place} */ (plot.place);
    plot.closing = true;
    this.crew.leave(place.id);
    if (!place.rule.keeps) this.town.bits.dust(plot.cell.x - 0.8, plot.cell.z - 0.8, 14, 1.9);
    this.#draw(plot, 1.3, { tumble: !place.rule.keeps });
    this.clearing.add(place.id);
    yield 0.9;
  }

  /** The clearing crew takes a site down and leaves it to the trees. @param {string} id @returns {Scene | null} */
  #clear(id) {
    const plot = this.plotOf(id);
    if (!plot?.closing) return null;
    const { clearers, town: { bits } } = this;
    const { x, z } = plot.cell;
    const director = this;
    return (function* () {
      clearers.load('nothing');
      yield clearers.go(plot.cell) + 0.1;
      // The place can come back at any moment. Then the crew packs up and leaves it alone.
      if (!plot.closing) return;
      clearers.send(plot.cell);
      yield 2.6;
      if (!plot.closing) return clearers.send(null);
      const kept = plot.place?.rule.keeps;
      plot.place = null;
      if (!kept) bits.dust(x - 0.8, z - 0.8, 18, 2.2);
      director.#draw(plot, 2.6, { tumble: !kept, bare: true });
      yield 1.7;
      if (!kept) bits.dust(x - 0.8, z - 0.8, 12, 1.4);
      clearers.load(kept ? 'keepsake' : 'rubble');
      yield 0.8;
      clearers.send(null);
      yield 1.9;
      if (plot.closing) director.#release(plot, id, 1.8);
      yield 1;
    })();
  }

  // ── Without a scene ──────────────────────────────────────────────────────────────────────────

  /** @param {string} id @param {number} seconds */
  #settle(id, seconds) {
    const { ledger, layout } = this.town;
    const place = ledger.places.get(id);
    const old = this.plotOf(id);
    if (!place) {
      if (old?.place && !old.closing && seconds) for (const _ of this.#close(old));
      else this.#clearAtOnce(id, seconds);
      return;
    }
    const index = layout.take(id);
    if (index === undefined) return;
    this.#layLand(seconds);
    const plot = /** @type {Plot} */ (this.plots.get(index));
    Object.assign(plot, { place, closing: false });
    this.#draw(plot, seconds);
    this.#bridge(seconds);
    this.#fillMiddle(seconds);
    this.crew.show(place, plot.cell, !seconds);
  }

  /** @param {string} id @param {number} seconds */
  #clearAtOnce(id, seconds) {
    const plot = this.plotOf(id);
    if (!plot || this.town.ledger.places.has(id)) return;
    this.crew.leave(id);
    plot.place = null;
    this.#release(plot, id, seconds);
  }

  // ── The plots ────────────────────────────────────────────────────────────────────────────────

  /** Gives a plot back to the trees. @param {Plot} plot @param {string} id @param {number} seconds */
  #release(plot, id, seconds) {
    Object.assign(plot, { place: null, closing: false });
    this.town.layout.release(id);
    this.#draw(plot, seconds);
    this.#bridge(seconds);
  }

  /** Makes sure all the land is there. New land rises. @param {number} seconds @returns {boolean} whether there was any */
  #layLand(seconds) {
    const { stage, layout, onLand } = this.town;
    const fresh = layout.land().filter((cell) => !this.plots.has(cell.index));
    for (const cell of fresh) this.#draw(this.#addPlot(cell, seconds ? 1 : 0), 0);
    if (!fresh.length) return false;
    stage.around.addLand(fresh, layout.shape.outline);
    onLand();
    return true;
  }

  /** @param {Cell} cell @param {number} depth @returns {Plot} */
  #addPlot(cell, depth) {
    const { stage } = this.town;
    const scenery = new Scenery(stage);
    scenery.group.position.set(cell.x, -DEEP * depth, cell.z);
    stage.scene.add(scenery.group);
    const plot = { cell, scenery, place: null, closing: false, depth };
    this.plots.set(cell.index, plot);
    return plot;
  }

  /** Draws the plots whose bridge comes, goes or turns. @param {number} seconds */
  #bridge(seconds) {
    const bridges = this.town.layout.bridges();
    for (const plot of this.plots.values()) {
      if (this.#bridges.get(plot.cell.index) !== bridges.get(plot.cell.index)) this.#draw(plot, seconds);
    }
  }

  /** Puts what finished places left behind in the middle of town. @param {number} seconds */
  #fillMiddle(seconds) {
    const { keepsakes } = this.town.ledger;
    if (keepsakes === this.#keepsakes) return;
    this.#keepsakes = keepsakes;
    this.#draw(/** @type {Plot} */ (this.plots.get(0)), seconds);
  }

  /** How a place looks once it is gone. One that finished is packed up neatly, any other falls apart. @param {Place} place */
  #lastRule({ rule }) {
    const { gone } = this.town.ledger.rules;
    return rule.keeps ? { ...gone, shows: ['hall'] } : gone;
  }

  /** @param {Plot} plot @param {number} seconds @param {{ tumble?: boolean, bare?: boolean }} [how] */
  #draw(plot, seconds, { tumble = false, bare = false } = {}) {
    const { architect, layout, ledger, onDraw } = this.town;
    const { cell, place, closing } = plot;
    const bridge = layout.bridges().get(cell.index);
    this.#bridges.set(cell.index, bridge);
    const drawing = architect.plot(cell, {
      place: place && closing ? { ...place, rule: this.#lastRule(place), crew: [] } : (place ?? undefined),
      bare, bridge, keepsakes: this.#keepsakes, done: ledger.done,
    });
    plot.scenery.show(drawing, { seconds, tumble });
    onDraw();
  }
}
