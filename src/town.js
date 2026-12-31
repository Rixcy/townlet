import { Architect } from './architect.js';
import { Bits } from './bits.js';
import { Board } from './board.js';
import { FADE } from './cover.js';
import { Details } from './details.js';
import { Director } from './director.js';
import { make, write } from './dom.js';
import { listen } from './feed.js';
import { Figures } from './figures.js';
import { Labels, LOUD } from './labels.js';
import { Layout } from './layout.js';
import { Ledger } from './ledger.js';
import { clamp, smooth } from './maths.js';
import { readMessages } from './messages.js';
import { mergeRules } from './rules.js';
import { createSimulation } from './simulator.js';
import { Sounds } from './sounds.js';
import { createRenderer, Stage } from './stage.js';
import { css } from './style.js';
import { Viewer } from './viewer.js';
import { cove } from './worlds/cove.js';

/** @typedef {import('./world.js').World} World */
/** @typedef {import('./messages.js').PlaceInput} PlaceInput */
/** @typedef {import('./messages.js').Message} Message */

/**
 * @typedef {object} TownOptions
 * @property {World} [world] what the town looks like; `cove` when you leave it out
 * @property {'day' | 'night' | 'auto' | 'clock'} [mode] 'auto' follows the system's light or dark setting, 'clock' the time of day
 * @property {'3d' | '2d'} [view] '2d' shows the town as a flat map, seen from straight above; '3d' when you leave it out
 * @property {Record<string, import('./rules.js').RuleInput>} [rules] your own states, or other words for the ones there are
 * @property {Record<string, string>} [sounds] audio file URLs by state, for example `{ waiting: '/bell.mp3' }`
 * @property {string} [title] the name under the middle of town
 * @property {boolean} [board] false leaves out the numbers under the town
 * @property {'auto' | 'full' | 'still'} [motion] 'auto' follows the system's reduced motion setting
 * @property {number} [fps] the most pictures a second, 30 unless you say otherwise
 * @property {string} [remember] a name to remember the town by, so a reload puts every place back on its own plot
 * @property {(place: PlaceInput | null) => void} [onSelect] called when someone picks a place, or lets go of it
 */

/** @typedef {{ stage: Stage, figures: Figures, director: Director, building: Generator<void, void>, built: boolean, prepared: boolean }} Scene */

/** How long after a start everything that comes in counts as old news, in milliseconds. */
const CATCH_UP = 1000;
/** Night takes this long to fall, in seconds. */
const DUSK = 4;
/** Climbing from beside the town to straight above it takes this long, in seconds. */
const CLIMB = 1.4;
/** A new world is built for this many milliseconds at a time, so the page never waits for it. */
const SLICE = 8;
/** About how wide a plot is, for the size of its label. */
const PLOT = 9.7;
/** A large town on a sharp screen is drawn with about this many pixels, because more only cost time. It never gets less than one for each pixel of the page. */
const PIXELS = 4e6;
/** The longest step that `advance` takes at once, in seconds. */
const STEP = 1 / 20;

/**
 * Puts a living town in an element.
 *
 *     const town = createTown('#town');
 *     town.set([{ id: 'api', name: 'Checkout API', state: 'working', crew: ['Ada', 'Lin'] }]);
 *
 * @param {string | Element} target an element, or a selector for one
 * @param {TownOptions} [options]
 */
export function createTown(target, options = {}) {
  const element = typeof target === 'string' ? document.querySelector(target) : target;
  if (!element) throw new TypeError(`Townlet: there is no element "${target}" to build a town in.`);
  return new Town(element, options);
}

export class Town {
  #options;
  #frame = make('div', { class: 'townlet' });
  #stageBox = make('div', { class: 'stage' });
  #said = make('div', { class: 'said', role: 'status' });
  #sorry = make('p', { class: 'sorry', hidden: true }, 'This browser cannot draw the town, but the details have everything.');
  /** It stays when the world changes, with every shader that the next one needs as well. @type {ReturnType<typeof createRenderer> | null} */
  #renderer = null;
  /** @type {Scene | null} what is on the stage, or nothing without WebGL */
  #scene = null;
  /** The world that is still in view while the next one gets ready. @type {Scene | null} */ #leaving = null;
  /** @type {World} */ #world;
  /** @type {Ledger} */ #ledger;
  /** @type {Sounds | undefined} */ #sounds;
  /** @type {Layout} */ #layout;
  /** @type {Set<() => void>} */ #cleanUps = new Set();
  /** @type {Set<() => void>} */ #feeds = new Set();
  /** @type {ReturnType<typeof createSimulation> | null} */ #simulation = null;
  /** The sample data stays on screen after the clock stops. Never save it as a real town. */
  #sample = false;
  #viewer = new Viewer();
  /** @type {Labels} */ #labels;
  /** @type {Board} */ #board;
  /** @type {Details} */ #details;
  /** @type {HTMLButtonElement} */ #more;
  /** @type {HTMLButtonElement} */ #hold;
  #next = make('button', { type: 'button', hidden: true, title: 'Pause and show the next simulation update' }, 'Step');
  /** What has a label right now. @type {Set<string>} */ #named = new Set();
  #warned = new Set();

  #mode = 'auto';
  #view = '3d';
  #motion = 'auto';
  #paused = false;
  #seen = true;
  #night = 0;
  /** From 0, where the town stands, to 1, where it is a flat map. */
  #above = 0;
  #now = 0;
  #last = 0;
  #request = 0;
  /** Seconds of drawing left to do while the town stands still. */
  #unsettled = 3;
  #quietUntil = performance.now() + CATCH_UP;
  #started = false;
  /** Whether the words around the picture have to be written again. */
  #changed = true;
  /** @type {string | null} */ #picked = null;
  /** @type {ReturnType<typeof setTimeout> | undefined} */ #saving;
  /** Counts frames that come late. A slow computer gets fewer pixels of the screen for each one of the page. */
  #slow = { frames: 0, late: 0, most: 2 };
  /** How sharp the screen was when the picture last got its size. */
  #sharpness = 0;
  #wantsCalm = matchMedia('(prefers-reduced-motion: reduce)');
  #wantsDark = matchMedia('(prefers-color-scheme: dark)');

  /** @param {Element} element @param {TownOptions} options */
  constructor(element, options) {
    this.#options = options;
    this.#world = options.world ?? cove;
    this.#mode = options.mode ?? 'auto';
    this.#view = options.view ?? '3d';
    this.#motion = options.motion ?? 'auto';
    this.#night = this.#dark ? 1 : 0;
    this.#above = this.#view === '2d' ? 1 : 0;
    this.#ledger = new Ledger(mergeRules(this.#world.rules, options.rules));
    if (options.sounds && Object.keys(options.sounds).length) this.#sounds = new Sounds(options.sounds);
    this.#layout = new Layout(this.#world.shape);
    this.#remember();

    const root = this.#frame.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [sheet];

    this.#labels = new Labels((id) => this.focus(id));
    this.#details = new Details(this.#ledger, {
      css: (color, i) => this.#css(color, i),
      onPick: (id) => this.#pick(id),
      onClose: () => this.details(false),
    });
    this.#more = make('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'townlet-details' }, 'Details');
    this.#more.addEventListener('click', () => this.details(!this.#details.open));
    this.#hold = make('button', { type: 'button' });
    this.#hold.addEventListener('click', () => (this.#paused ? this.resume() : this.pause()));
    this.#next.addEventListener('click', this.stepSimulation);
    this.#board = new Board(this.#ledger, (color) => this.#css(color), [this.#hold, this.#next, this.#more]);

    this.#stageBox.append(this.#sorry, this.#labels.element, this.#details.element);
    root.append(this.#stageBox, this.#said);
    if (options.board !== false) root.append(this.#board.element);
    element.append(this.#frame);

    this.#open();
    this.#listen();
    this.#paint();
    this.#calm();
    this.#request = requestAnimationFrame(this.#tick);
  }

  // ── What goes in ─────────────────────────────────────────────────────────────────────────────

  /**
   * Shows exactly these places. Places that are not in the list are gone.
   * @param {PlaceInput[]} places
   */
  set = (places) => {
    this.apply({ type: 'town', places });
  };

  /**
   * Takes in one message, a list of them, or either as JSON text. A message that makes no sense is
   * skipped with a warning in the console.
   * @param {Message | Message[] | string} message
   */
  apply = (message) => {
    const { messages, problems } = readMessages(message);
    for (const problem of problems) {
      if (this.#warned.has(problem) || this.#warned.size > 20) continue;
      this.#warned.add(problem);
      console.warn(`Townlet skipped a message: ${problem}.`);
    }
    if (!messages.length) return;
    // The first look at a town shows it as it is. Only what happens after that is worth a scene.
    const whole = messages.some(({ type }) => type === 'all');
    const catchingUp = performance.now() < this.#quietUntil || (whole && !this.#started);
    const settled = this.#still || !this.#seen || catchingUp;
    if (whole) this.#started = true;
    const before = new Map([...this.#ledger.places].map(([id, place]) => [id, place.state]));
    const changed = this.#ledger.apply(messages, settled);
    // Even off screen, ring once for the most urgent change that has a sound.
    let sound;
    for (const [id, state] of changed) {
      this.#scene?.director.changed(id, settled);
      if (before.get(id) === state) continue;
      this.#sounds?.pending.delete(id);
      if (catchingUp) continue;
      const place = this.#ledger.places.get(id);
      if (!settled && place && place.rule.urgency >= LOUD) write(this.#said, `${place.name}: ${place.rule.label}`);
      const url = this.#sounds?.urls.get(state);
      if (url) {
        const { urgency } = this.#ledger.ruleFor(state);
        if (!sound || urgency > sound.urgency) sound = { id, url, urgency };
      }
    }
    if (sound) this.#sounds?.play(sound);
    if (settled) this.#viewer.arrive();
    // Settled places have taken their old plots by now. Later ones have to take what is free.
    if (whole || performance.now() > this.#quietUntil) this.#layout.forget();
    this.#changed = true;
    this.#stir();
    this.#save();
  };

  /** A fresh JSON message with the current places, board numbers and recent news. */
  snapshot = () => this.#ledger.snapshot();

  /**
   * Starts a fresh day with sample data. Try `town.simulate()` or `town.simulate('busy')`.
   * @param {import('./simulator.js').SimulationOptions} [options]
   * @returns {() => void} stops this run, leaving its last update on screen
   */
  simulate = (options = {}) => {
    if (this.#feeds.size) throw new Error('Townlet: disconnect live feeds before simulating.');
    const run = createSimulation(options, this.apply);
    if (this.#saving) this.#store();
    this.startOver();
    this.#sample = true;
    this.#simulation = run;
    this.#next.hidden = false;
    run.step();
    if (!this.#paused) run.resume();
    return () => {
      if (this.#simulation === run) this.#stopSimulation();
    };
  };

  /** Pauses on the next complete update. Does nothing without a simulation. */
  stepSimulation = () => {
    if (!this.#simulation) return;
    if (!this.#paused) this.pause();
    this.#simulation.step();
  };

  #stopSimulation() {
    this.#simulation?.pause();
    this.#simulation = null;
    this.#next.hidden = true;
  }

  /**
   * Empties the town for something else to show, under another title and with rules of its own. It
   * keeps its world and everything the graphics card has, so this is much quicker than a new town.
   * What you leave out stays as it was.
   * @param {Pick<TownOptions, 'title' | 'rules'>} [options]
   */
  startOver = ({ title = this.#options.title, rules = this.#options.rules } = {}) => {
    this.#stopSimulation();
    this.#sounds?.pending.clear();
    this.#sample = false;
    this.#options = { ...this.#options, title, rules };
    this.#ledger.clear(mergeRules(this.#world.rules, rules));
    this.#details.update();
    this.#scene?.director.clear();
    this.#layout.forget();
    this.#viewer.focus(null);
    this.#viewer.arrive();
    this.#board.clear();
    write(this.#said, '');
    this.#quietUntil = performance.now() + CATCH_UP;
    this.#started = false;
    this.#changed = true;
    this.#stir();
    this.#save();
  };

  /**
   * Listens to an address: Server-Sent Events, lines of JSON, a WebSocket, or plain JSON that is
   * read again every few seconds. It reconnects by itself.
   * @param {string} url
   * @param {{ headers?: Record<string, string> }} [options]
   * @returns {() => void} stops listening
   */
  connect = (url, { headers } = {}) => {
    if (this.#sample) this.startOver();
    const stop = listen(url, {
      headers,
      onMessage: this.apply,
      // Whatever was missed while the line was down has already happened.
      onOpen: () => (this.#quietUntil = performance.now() + CATCH_UP),
    });
    this.#feeds.add(stop);
    return () => {
      if (this.#feeds.delete(stop)) stop();
    };
  };

  // ── What it looks like ───────────────────────────────────────────────────────────────────────

  /** Shows the same places in another world. Hex and round plots lie in the same spots, square ones do not. @param {World} world */
  setWorld = (world) => {
    const plots = this.#layout.save();
    this.#world = world;
    this.#ledger.rules = mergeRules(world.rules, this.#options.rules);
    for (const place of this.#ledger.places.values()) place.rule = this.#ledger.ruleFor(place.state);
    this.#layout = new Layout(world.shape);
    this.#layout.restore(plots);
    this.#open();
    this.#layout.forget();
    this.#paint();
  };

  /** Changes the name under the middle of town. @param {string} title */
  setTitle = (title) => {
    this.#options = { ...this.#options, title };
    this.#changed = true;
    this.#stir();
  };

  /** @param {'day' | 'night' | 'auto' | 'clock'} mode */
  setMode = (mode) => {
    this.#mode = mode;
    this.#paint();
  };

  /** Shows the same town as a flat map, or lets it stand up again. @param {'3d' | '2d'} view */
  setView = (view) => {
    this.#view = view;
    this.#stir();
  };

  /** @param {'auto' | 'full' | 'still'} motion */
  setMotion = (motion) => {
    this.#motion = motion;
    this.#calm();
  };

  /** Goes to a place and unfolds its details, or steps back with null. @param {string | null} id */
  focus = (id) => {
    if (id === null) this.details(false);
    else if (this.#ledger.places.has(id)) this.details(true, id);
  };

  /** Opens or closes the panel with every place and everyone at work. @param {boolean} [open] @param {string | null} [id] */
  details = (open = true, id = null) => {
    const wasOpen = this.#details.open;
    this.#details.toggle(open, id);
    this.#more.setAttribute('aria-expanded', String(open));
    if (wasOpen && !open) this.#more.focus({ preventScroll: true });
    this.#stir();
  };

  /** Holds the picture and simulation still. Live messages still show, without a scene. */
  pause = () => {
    this.#paused = true;
    this.#simulation?.pause();
    this.#calm();
  };

  resume = () => {
    this.#paused = false;
    this.#simulation?.resume();
    this.#calm();
  };

  /** How heavy the town is right now, for whoever makes a world. */
  inspect = () => {
    const { render, memory, programs } = this.#renderer?.info ?? {};
    return {
      places: this.#ledger.places.size,
      waiting: (this.#scene?.director.changes.length ?? 0) + (this.#scene?.director.clearing.length ?? 0),
      drawCalls: render?.calls ?? 0,
      triangles: render?.triangles ?? 0,
      geometries: memory?.geometries ?? 0,
      textures: memory?.textures ?? 0,
      programs: programs?.length ?? 0,
      pixelRatio: this.#ratio,
    };
  };

  /** Lets time pass at once and draws what is there then, for pictures and tests. @param {number} seconds */
  advance = (seconds) => {
    this.#reveal();
    const steps = Math.max(1, Math.ceil(seconds / STEP));
    const dt = seconds / steps;
    for (let i = 1; i <= steps; i++) {
      this.#step(dt, i === steps);
      // What the browser animates by itself has to keep up.
      for (const animation of this.#frame.shadowRoot?.getAnimations() ?? []) animation.currentTime = Number(animation.currentTime) + dt * 1000;
    }
  };

  /** Takes the town away and gives back everything it used. */
  destroy = () => {
    cancelAnimationFrame(this.#request);
    this.#stopSimulation();
    this.#sounds?.destroy();
    for (const stop of this.#feeds) stop();
    this.#feeds.clear();
    for (const cleanUp of this.#cleanUps) cleanUp();
    this.#cleanUps.clear();
    this.#store();
    for (const scene of [this.#leaving, this.#scene]) if (scene) this.#close(scene);
    this.#leaving = this.#scene = null;
    this.#renderer?.dispose();
    this.#renderer?.forceContextLoss();
    this.#frame.remove();
  };

  // ── Inside ───────────────────────────────────────────────────────────────────────────────────

  get #still() {
    return this.#paused || (this.#motion === 'auto' ? this.#wantsCalm.matches : this.#motion === 'still');
  }

  get #ratio() {
    const { clientWidth, clientHeight } = this.#stageBox;
    const enough = Math.max(1, Math.sqrt(PIXELS / (clientWidth * clientHeight || 1)));
    return Math.min(this.#slow.most, devicePixelRatio, enough);
  }

  get #dark() {
    if (this.#mode === 'clock') return new Date().getHours() < 7 || new Date().getHours() >= 19;
    return this.#mode === 'auto' ? this.#wantsDark.matches : this.#mode === 'night';
  }

  /** Sets the stage for the world there is now. The one before it stays in view until this one is ready. */
  #open() {
    if (this.#leaving) this.#close(/** @type {Scene} */ (this.#scene)); // Nobody has seen this one yet.
    else if (this.#scene) this.#leaving = this.#scene;
    else {
      const canvas = make('canvas', { 'aria-hidden': 'true' });
      try {
        this.#renderer = createRenderer(canvas);
      } catch {
        this.#sorry.hidden = false;
        return;
      }
      this.#stageBox.prepend(canvas);
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE * 1000, easing: 'ease' });
    }
    const stage = new Stage(/** @type {NonNullable<typeof this.#renderer>} */ (this.#renderer), this.#world);
    const architect = new Architect(this.#world, stage.palette);
    const figures = new Figures(stage);
    for (const index of [0, 1, 2]) figures.learn(`crew ${index}`, architect.draw('worker', { role: 'crew', index }));
    figures.learn('reviewer', architect.draw('worker', { role: 'reviewer', index: 0 }));
    figures.learn('clearer', architect.draw('worker', { role: 'clearer', index: 0 }));
    const bits = new Bits(figures, architect, stage.palette);
    const director = new Director({
      stage, architect, figures, bits, layout: this.#layout, ledger: this.#ledger, viewer: this.#viewer,
      onLand: () => stage.setReach(Math.max(...this.#layout.land().map(({ x, z }) => Math.hypot(x, z)))),
      onDraw: () => (this.#changed = true),
    });
    const scene = { stage, figures, director, building: director.build(), built: false, prepared: false };
    this.#scene = scene;
    stage.setNight(smooth(this.#night));
    scene.building.next();
    if (this.#leaving) stage.prepare().then(() => (scene.prepared = true));
    else {
      this.#resize();
      director.rehearse();
      for (const _ of scene.building);
    }
    this.#stir();
  }

  /** Builds a little more of the next world. */
  #build() {
    const scene = /** @type {Scene} */ (this.#scene);
    const start = performance.now();
    while (!scene.built && performance.now() - start < SLICE) scene.built = scene.building.next().done ?? false;
  }

  /** Moves on to the next world, if there is one. A picture of the last one covers it for now. */
  #reveal() {
    if (!this.#leaving || !this.#scene) return;
    const { stage, director, building } = this.#scene;
    for (const _ of building);
    if (!stage.cover?.taken) {
      this.#leaving.stage.render(this.#now);
      stage.take();
    }
    const last = this.#leaving;
    this.#leaving = null;
    this.#resize();
    director.rehearse();
    // This world uses the shaders that both of them need by now, so the renderer keeps those.
    this.#close(last);
  }

  /** @param {Scene} scene */
  #close(scene) {
    scene.director.dispose();
    scene.figures.dispose();
    scene.stage.dispose();
  }

  /** @param {number} time */
  #tick = (time) => {
    this.#request = requestAnimationFrame(this.#tick);
    if (this.#leaving && this.#seen) this.#build();
    const dt = (time - this.#last) / 1000;
    const wanted = 1 / (this.#options.fps ?? 30);
    if (!this.#seen || dt < wanted * 0.92) return;
    this.#last = time;
    this.#watchSpeed(dt, wanted);
    // A window can move to a sharper screen without changing its size.
    if (this.#sharpness !== devicePixelRatio) this.#resize();
    this.#step(Math.min(dt, 0.1));
  };

  /** @param {number} dt @param {boolean} [draw] */
  #step(dt, draw = true) {
    const still = this.#still;
    this.#unsettled -= dt;
    if (!still) this.#now += dt;
    if (this.#changed) {
      this.#changed = false;
      this.#board.update();
      this.#details.update();
      this.#nameAll();
    }
    this.#board.tick(this.#paused ? 0 : dt);
    this.#details.tick(dt);
    // A town that stands still is only drawn again when something is new.
    if (!this.#scene || (still && this.#unsettled <= 0)) return;

    if (this.#leaving) {
      // Taking the picture and drawing the next world for the first time are each a frame of their own, so neither comes late.
      const { stage: { cover }, stage, built, prepared } = this.#scene;
      if (cover?.ready) this.#reveal();
      else if (!cover?.taken) {
        this.#leaving.stage.uncover(dt);
        this.#leaving.stage.render(this.#now);
        if (built && prepared) stage.take();
      }
      return this.#stir();
    }
    const { stage, figures, director } = this.#scene;
    const night = this.#dark ? 1 : 0;
    if (this.#night !== night) {
      this.#night = still ? night : clamp(this.#night + Math.sign(night - this.#night) * (dt / DUSK));
      stage.setNight(smooth(this.#night));
    }
    const above = this.#view === '2d' ? 1 : 0;
    this.#above = still ? above : clamp(this.#above + Math.sign(above - this.#above) * (dt / CLIMB));
    director.tick(dt, this.#now, still);
    figures.update();
    this.#viewer.fit(this.#layout.used, stage.aspect, smooth(this.#above));
    this.#viewer.aside = this.#details.open ? this.#details.element.offsetWidth / Math.max(1, stage.view.width) : 0;
    stage.aim(this.#viewer.tick(dt, this.#now, still));
    stage.uncover(dt);
    if (!draw || !stage.view.width) return;
    stage.render(this.#now);
    const { width, height } = stage.view;
    // From above a plot is half as deep again, and its label has that much more room.
    const plot = PLOT * (1 + stage.framing.above * 0.5);
    this.#labels.place(this.#spotOf, { width, room: (height / (stage.framing.size * 2)) * plot }, dt);
  }

  /** Where a label goes: just in front of its plot. @param {string} id */
  #spotOf = (id) => {
    const { stage, director } = /** @type {Scene} */ (this.#scene);
    const [plot, out] = id === '' ? [director.plots.get(0), 4.1] : [director.plotOf(id), 3.2];
    return plot && stage.toScreen(plot.cell.x + out, 0, plot.cell.z + out);
  };

  /** Writes the names under the plots. They always say what is true, even when the picture is a moment behind. */
  #nameAll() {
    const { places, rules, done } = this.#ledger;
    this.#labels.show('', {
      name: this.#options.title ?? 'Old Town', state: `${done} ${rules.done.label.toLowerCase()}`, color: '', urgency: 5,
    });
    const names = new Set(places.keys());
    for (const { place } of this.#scene?.director.plots.values() ?? []) if (place) names.add(place.id);
    for (const id of this.#named) {
      if (names.has(id)) continue;
      this.#labels.hide(id);
      this.#named.delete(id);
    }
    for (const id of names) {
      const place = places.get(id);
      const shown = place ?? this.#scene?.director.plotOf(id)?.place;
      if (!shown || this.#layout.plotOf(id) === undefined) continue;
      const rule = place ? place.rule : rules.gone;
      this.#named.add(id);
      this.#labels.show(id, {
        name: shown.name, state: rule.label, color: this.#css(rule.color), urgency: rule.urgency, quiet: !place,
        crew: place ? place.crew.flatMap(({ awake }, i) => (awake ? [this.#css('crew', i)] : [])) : [],
      });
    }
  }

  /** @param {string | null} id */
  #pick(id) {
    if (id === this.#picked) return;
    this.#picked = id;
    const plot = id === null ? undefined : this.#scene?.director.plotOf(id);
    this.#viewer.focus(plot?.cell ?? null);
    this.#labels.pick(id);
    this.#stir();
    const place = id === null ? undefined : this.#ledger.places.get(id);
    this.#options.onSelect?.(place ? { id: place.id, name: place.name, state: place.state, progress: place.progress, note: place.note, link: place.link } : null);
  }

  /** A palette colour as CSS. Colours for people and states are those of the day, so they stay easy to tell apart. */
  #css(/** @type {string} */ name, i = 0) {
    const world = this.#world;
    const value = (this.#dark && name !== 'crew' ? world.night : world.day)[name] ?? name;
    return Array.isArray(value) ? value[i % value.length] : value;
  }

  /** Gives the board and the labels the colours of the hour. */
  #paint() {
    const style = this.#frame.style;
    for (const name of ['panel', 'ink', 'muted', 'accent', 'haze']) style.setProperty(`--${name}`, this.#css(name));
    style.setProperty('--line', 'color-mix(in srgb, var(--ink) 13%, transparent)');
    style.setProperty('--glow', `color-mix(in srgb, ${this.#css('light')} 45%, var(--ink))`);
    style.setProperty('--up', this.#css('working'));
    style.setProperty('--down', this.#css('failed'));
    this.#changed = true;
    this.#stir();
  }

  /** Starts or stops everything that moves. */
  #calm() {
    const still = this.#still;
    this.#hold.textContent = this.#paused ? 'Resume' : 'Pause';
    this.#frame.classList.toggle('still', still);
    this.#board.setStill(still);
    if (still) this.#scene?.director.settleAll();
    this.#stir();
  }

  /** Something is new, so a town that stands still has to be drawn again. */
  #stir() {
    this.#unsettled = 2.5;
  }

  #listen() {
    const on = (/** @type {EventTarget} */ target, /** @type {string} */ type, /** @type {(event: any) => void} */ act, /** @type {AddEventListenerOptions} */ options = {}) => {
      target.addEventListener(type, act, options);
      this.#cleanUps.add(() => target.removeEventListener(type, act, options));
    };
    on(this.#wantsDark, 'change', () => this.#paint());
    on(this.#wantsCalm, 'change', () => this.#calm());

    let onScreen = true;
    const look = () => {
      const seen = onScreen && document.visibilityState === 'visible';
      if (seen === this.#seen) return;
      this.#seen = seen;
      this.#board.setRunning(seen);
      // Nobody watches scenes that play to an empty room, and nobody wants to see them all later.
      if (!seen) this.#scene?.director.settleAll();
      this.#stir();
    };
    on(document, 'visibilitychange', look);
    on(window, 'pagehide', () => this.#saving && this.#store());
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      look();
    });
    watcher.observe(this.#frame);
    const sizer = new ResizeObserver(() => {
      this.#resize();
      // A canvas that gets a size is empty, so it is drawn again before the browser shows it.
      (this.#leaving ?? this.#scene)?.stage.render(this.#now);
    });
    sizer.observe(this.#stageBox);
    this.#cleanUps.add(() => {
      watcher.disconnect();
      sizer.disconnect();
    });
    const hour = setInterval(() => this.#mode === 'clock' && this.#paint(), 60000);
    this.#cleanUps.add(() => clearInterval(hour));

    /** @type {[number, number] | null} */
    let held = null;
    on(this.#stageBox, 'pointerdown', (event) => {
      if (event.button || !(event.target instanceof HTMLCanvasElement)) return;
      held = [event.clientX, event.clientY];
      this.#stageBox.setPointerCapture(event.pointerId);
    });
    on(this.#stageBox, 'pointermove', (event) => {
      if (!held) return;
      this.#viewer.drag(event.clientX - held[0], event.clientY - held[1], this.#stageBox.clientHeight);
      held = [event.clientX, event.clientY];
      this.#stir();
    });
    for (const type of ['pointerup', 'pointercancel']) on(this.#stageBox, type, () => (held = null));
    on(this.#stageBox, 'wheel', (event) => {
      // On a page that scrolls, the wheel scrolls. A pinch always zooms.
      const page = document.scrollingElement;
      const scrolls = page && page.scrollHeight > page.clientHeight + 1;
      if ((scrolls && !event.ctrlKey) || !(event.target instanceof HTMLCanvasElement)) return;
      event.preventDefault();
      this.#viewer.zoom(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0016)));
      this.#stir();
    }, { passive: false });
  }

  #resize() {
    const { clientWidth, clientHeight } = this.#stageBox;
    const stage = (this.#leaving ?? this.#scene)?.stage;
    if (!stage || !clientWidth || !clientHeight) return;
    const { pixel } = stage.world.look;
    this.#sharpness = devicePixelRatio;
    stage.renderer.domElement.style.imageRendering = pixel ? 'pixelated' : '';
    stage.resize(clientWidth, clientHeight, pixel ? 1 / pixel : this.#ratio);
    this.#stir();
  }

  /** Draws fewer pixels when a computer cannot keep up. @param {number} dt @param {number} wanted */
  #watchSpeed(dt, wanted) {
    const slow = this.#slow;
    slow.frames++;
    if (dt > wanted * 1.6) slow.late++;
    if (slow.frames < 150) return;
    if (slow.late > 75 && this.#ratio > 0.75) {
      slow.most = Math.max(0.75, this.#ratio * 0.8);
      this.#resize();
    }
    slow.frames = slow.late = 0;
  }

  /** Puts back what was remembered from last time. */
  #remember() {
    if (!this.#options.remember) return;
    try {
      const { plots, keepsakes, done } = JSON.parse(localStorage.getItem(`townlet:${this.#options.remember}`) ?? '{}');
      this.#layout.restore(plots);
      if (Array.isArray(keepsakes)) this.#ledger.keepsakes = keepsakes.filter((k) => typeof k?.id === 'string').slice(0, 9);
      if (Number.isInteger(done)) this.#ledger.done = done;
    } catch {
      // Storage can be switched off or hold something else. The town starts fresh.
    }
  }

  /** Remembers the town in a moment, so a flood of messages is written down once. */
  #save() {
    this.#saving ??= setTimeout(() => this.#store(), 1000);
  }

  #store() {
    clearTimeout(this.#saving);
    this.#saving = undefined;
    if (this.#sample || !this.#options.remember) return;
    try {
      const { keepsakes, done } = this.#ledger;
      localStorage.setItem(`townlet:${this.#options.remember}`, JSON.stringify({ plots: this.#layout.save(), keepsakes, done }));
    } catch {
      // Without storage a reload simply starts a fresh town.
    }
  }
}
