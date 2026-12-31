/** Opens every example the way a visitor would. Set BROWSER to webkit or firefox to use another browser than Chromium. */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import { serve } from '../../examples/serve.js';

/** @type {import('playwright').Browser} */
let browser;
before(async () => {
  const other = { firefox, webkit }[process.env.BROWSER ?? ''];
  browser = await (other ? other.launch() : chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist'] }));
});
after(() => browser.close());

const example = (name) => new URL(`../../examples/${name}`, import.meta.url).href;

/** Opens a page, and collects everything it complains about. */
async function visit(t, url, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ...options });
  t.after(() => page.close());
  const complaints = [];
  page.on('console', (message) => {
    // The browser has remarks of its own, such as Chromium's without a graphics card and Firefox's about how shadows are drawn.
    if (['warning', 'error'].includes(message.type()) && !/^\[(\.WebGL|JavaScript Warning)/.test(message.text())) complaints.push(message.text());
  });
  page.on('pageerror', (error) => complaints.push(error.message));
  await page.goto(url);
  return { page, complaints };
}

/** The label of a place, once it says all of this. */
const label = (page, ...texts) => texts.reduce((labels, hasText) => labels.filter({ hasText }), page.locator('.label')).first();

/** Where the labels of these places are, once they are all there. */
async function spots(page, ...names) {
  for (const name of names) await label(page, name).waitFor();
  return Promise.all(names.map((name) => label(page, name).boundingBox()));
}

/** A part of the page as it is painted, with four numbers for every pixel: red, green, blue and alpha. It can be made smaller first. */
async function pixels(part, size) {
  const picture = (await part.screenshot()).toString('base64');
  return part.page().evaluate(async ({ picture, size }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${picture}`;
    await image.decode();
    const { width, height } = size ?? image;
    const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
    context.drawImage(image, 0, 0, width, height);
    return { width, data: [...context.getImageData(0, 0, width, height).data] };
  }, { picture, size });
}

/** How many colours there are in the picture. An empty stage has one. */
async function colours(page) {
  const { data } = await pixels(page.locator('.stage'), { width: 96, height: 54 });
  return new Set(new Uint32Array(Uint8Array.from(data).buffer)).size;
}

/** Starts an example that is a server, and tells where it is. */
async function start(t, file, args = [], env = {}) {
  const server = spawn(process.execPath, [file, ...args], { cwd: new URL('../..', import.meta.url), env: { ...process.env, PORT: '0', ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => server.kill());
  const [said] = await once(server.stdout, 'data');
  return String(said).match(/http\S+/)[0];
}

test('script-tag.html shows three places, and a fire that goes out', async (t) => {
  const { page, complaints } = await visit(t, example('script-tag.html'));
  await label(page, 'Checkout API', 'Working').waitFor();
  await label(page, 'Login page', 'Needs you').waitFor();
  await label(page, 'Search', 'In review').waitFor();
  assert.ok((await colours(page)) > 300, 'nothing was drawn');
  await label(page, 'Login page', 'Working').waitFor();

  // A canvas that gets another size is empty. It has to be drawn again before the browser shows it.
  const resized = page.evaluate(() => new Promise((resolve) => {
    const canvas = document.querySelector('.townlet').shadowRoot.querySelector('canvas');
    let calls = 0;
    new ResizeObserver(() => calls++ && resolve(canvas.toDataURL().length)).observe(canvas);
  }));
  // Give the observer its first delivery even when a frame takes longer than 100 ms.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.setViewportSize({ width: 1000, height: 700 });
  assert.ok((await resized) > 100000, 'the picture was empty after a resize');
  assert.deepEqual(complaints, []);
});

test('busy-day.html moves to another world, and says everything in its details', async (t) => {
  const { page, complaints } = await visit(t, example('busy-day.html?size=20'));
  await label(page, 'Old Town', '9 done').waitFor();
  const crowd = await page.locator('.label').count();
  assert.ok(crowd > 14, `${crowd} labels`);
  const canvas = await page.locator('.townlet canvas').elementHandle();
  for (const world of ['Mesa', 'Circuit']) await page.getByRole('button', { name: world }).click();
  for (const name of ['Night', '2D']) await page.getByRole('button', { name }).click();
  assert.ok(await canvas.evaluate((it) => it.isConnected), 'another world got another canvas');
  assert.ok((await page.locator('.label').count()) > 14, 'places got lost on the way');
  assert.ok((await colours(page)) > 300, 'nothing was drawn');

  // Everything the town shows can be reached with the keyboard.
  await page.getByRole('button', { name: 'Details' }).focus();
  await page.keyboard.press('Enter');
  const first = page.locator('.details li button').first();
  assert.match(await first.textContent(), /Needs you/, 'whoever needs someone comes first');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.details li button[aria-expanded=true] + div').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.details').isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.shadowRoot.activeElement.textContent), 'Details');
  assert.deepEqual(complaints, []);
});

test('a simulation pauses, steps a whole turn and exports a reusable town', async (t) => {
  const { page, complaints } = await visit(t, example('busy-day.html?preset=quiet'), { reducedMotion: 'reduce', viewport: { width: 500, height: 600 } });
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const snapshot = () => page.evaluate(() => JSON.stringify(town.snapshot()));
  await click('Pause');
  await click('Busy');
  const initial = await snapshot();
  assert.ok(JSON.parse(initial).places.length > 12);
  await click('Step');
  const stepped = await snapshot();
  assert.notEqual(stepped, initial);
  await click('Busy');
  assert.equal(await snapshot(), initial);
  await click('Step');
  assert.equal(await snapshot(), stepped);
  const download = page.waitForEvent('download');
  await click('Save JSON');
  const json = await readFile(await (await download).path(), 'utf8');
  assert.deepEqual(JSON.parse(json), JSON.parse(stepped));
  await click('Resume');
  await page.waitForFunction((before) => JSON.stringify(town.snapshot()) !== before, stepped);
  await page.evaluate((data) => {
    town.startOver();
    town.apply(data);
  }, json);
  assert.equal(await page.getByRole('button', { name: 'Step', exact: true }).count(), 0);
  assert.deepEqual(JSON.parse(await snapshot()), JSON.parse(stepped));
  assert.deepEqual(complaints, []);
});

test('my-world.html draws every state, and lets time pass for a picture', async (t) => {
  const { page, complaints } = await visit(t, example('my-world.html'));
  for (const [name, words] of Object.entries({ planning: 'Planning', working: 'Working', reviewing: 'In review', waiting: 'Needs you', ready: 'Ready', done: 'Done', failed: 'Failed' })) {
    await label(page, `A ${name} place`, words).waitFor();
  }
  assert.ok((await colours(page)) > 300, 'nothing was drawn');
  for (const seconds of [0.4, 3, 7]) {
    // A canvas only holds its picture until the browser has shown it, so an empty one means that nothing was drawn just now.
    const size = await page.evaluate((s) => {
      town.advance(s);
      return document.querySelector('.townlet').shadowRoot.querySelector('canvas').toDataURL().length;
    }, seconds);
    assert.ok(size > 100000, `no picture after ${seconds} seconds`);
  }
  assert.deepEqual(complaints, []);
});

test('a town that starts over keeps its canvas and nothing else', async (t) => {
  const { page, complaints } = await visit(t, example('my-world.html'));
  await label(page, 'A failed place', 'Failed').waitFor();
  const kept = await page.evaluate(() => {
    const root = document.querySelector('.townlet').shadowRoot;
    const canvas = root.querySelector('canvas');
    town.apply([{ type: 'stat', id: 'teams', value: { Web: 9 } }, { type: 'news', text: 'Old news' }]);
    town.details(true);
    // Once everything that comes in gets a scene, one place is being built and another one cleared.
    town.advance(2);
    return new Promise((resolve) => setTimeout(() => {
      town.apply([{ type: 'place', id: 'late', name: 'Late place', state: 'working', crew: ['Ada'] }, { type: 'gone', id: 'failed' }]);
      town.advance(2);
      town.startOver({ title: 'Second town', rules: { working: { label: 'Packing' } } });
      town.apply([
        { type: 'town', places: [{ id: 'order', name: 'Order 1', state: 'working', crew: ['Lin'] }] },
        { type: 'stat', id: 'cost', value: 12 }, { type: 'stat', id: 'teams', value: { Packing: 2 } },
      ]);
      town.advance(1);
      resolve(root.querySelector('canvas') === canvas && root.querySelectorAll('canvas').length === 1);
    }, 1200));
  });
  assert.ok(kept, 'it got another canvas');
  await label(page, 'Order 1', 'Packing').waitFor();
  await label(page, 'Second town', '0 done').waitFor();
  assert.equal(await page.locator('.label').count(), 2);
  assert.equal(await page.locator('.details li button').count(), 1);
  assert.deepEqual(await page.locator('.figures h3').allTextContents(), ['cost', 'teams'], 'the numbers are not in the order they came in');
  assert.equal(await page.locator('.ticker').getByText('Old news').count(), 0);
  assert.deepEqual(await page.evaluate(() => [town.inspect().places, town.inspect().waiting]), [1, 0]);

  // Without any words it only forgets, and new places still come in with a scene later on.
  await page.evaluate(() => town.startOver());
  await label(page, 'Order 1').waitFor({ state: 'detached' });
  await label(page, 'Second town', '0 done').waitFor();
  await page.evaluate(() => town.setTitle('Third town'));
  await label(page, 'Third town').waitFor();
  assert.deepEqual(complaints, []);
});

test('my-world.html is a flat map in 2D, and stands up again in 3D', async (t) => {
  const { page, complaints } = await visit(t, example('my-world.html?view=2d'));
  const names = ['planning', 'working', 'reviewing', 'waiting', 'ready', 'done', 'failed'].map((state) => `A ${state} place`);
  /** Plots lie evenly on the ground, so on a map all neighbours are equally far apart. From the side the rows look closer together. */
  const look = async () => {
    const places = (await spots(page, ...names)).map(({ x, y, width }, i) => ({ name: names[i], x: x + width / 2, y }));
    const gaps = places.map((a) => Math.min(...places.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
    return { uneven: Math.max(...gaps) / Math.min(...gaps), order: places.sort((a, b) => a.x - b.x).map(({ name }) => name) };
  };
  const swap = (view) => page.evaluate((v) => {
    town.setView(v);
    town.advance(5);
  }, view);

  const map = await look();
  assert.ok(map.uneven < 1.02, `the map is ${map.uneven} uneven from the start`);
  await swap('3d');
  const standing = await look();
  assert.ok(standing.uneven > 1.1, `the town still lies flat, only ${standing.uneven} uneven`);
  assert.deepEqual(standing.order, map.order, 'places changed sides');
  await swap('2d');
  const again = await look();
  assert.ok(again.uneven < 1.02, `the map is ${again.uneven} uneven after a swap`);
  assert.ok((await colours(page)) > 300, 'nothing was drawn');
  assert.deepEqual(complaints, []);
});

test('Beat Bay keeps the islands and the mixing desk in time', async (t) => {
  const { page, complaints } = await visit(t, example('beat-bay/index.html'), { reducedMotion: 'reduce' });
  const island = page.locator('#town').getByRole('button', { name: 'Bass' });
  await island.click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.locator('#lights .now').waitFor();
  await page.getByRole('button', { name: 'Studio' }).click();
  const bass = page.locator('#editor').getByRole('button', { name: 'Bass', exact: true });
  assert.equal(await bass.getAttribute('aria-pressed'), 'false');
  await bass.click();
  assert.equal(await island.getAttribute('aria-pressed'), 'true');
  const pad = page.getByRole('button', { name: 'Drums, step 2', exact: true });
  const before = await pad.getAttribute('aria-pressed');
  await pad.click();
  assert.notEqual(await pad.getAttribute('aria-pressed'), before);
  await page.getByRole('button', { name: 'Reset' }).click();
  assert.equal(await pad.getAttribute('aria-pressed'), before);
  assert.deepEqual(complaints, []);
});

test('Star Post charges for distance, refunds a flight and reserves numbered stops', async (t) => {
  const { page, complaints } = await visit(t, example('star-post/index.html'), { reducedMotion: 'reduce', viewport: { width: 390, height: 790 } });
  const fly = (name) => page.getByRole('button', { name: new RegExp(`^${name},`) }).click();
  const readout = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
  await fly('Moss');
  await fly('Frost');
  await readout('4 fuel left');
  await page.getByRole('button', { name: 'Undo' }).click();
  await readout('7 fuel left');
  for (const name of ['Dune', 'Orbit', 'Frost', 'Sugar', 'Flare']) await fly(name);
  await page.getByRole('button', { name: 'Next run' }).click();
  await fly('Dune');
  assert.match(await page.locator('#notice').textContent(), /Frost/);
  await readout('0/6 delivered');
  await fly('Frost');
  await readout('1/6 delivered');
  assert.deepEqual(complaints, []);
});

test('Token Keys merges and splits islands as the message changes', async (t) => {
  const { page, complaints } = await visit(t, example('token-keys/index.html'), { reducedMotion: 'no-preference' });
  const message = page.getByRole('textbox', { name: 'Message' });
  const islands = page.locator('#town .island bdi');
  assert.equal(await islands.count(), 0);
  await message.fill('toke');
  assert.deepEqual(await islands.allTextContents(), ['t', 'oke']);
  await message.press('n');
  assert.deepEqual(await islands.allTextContents(), ['token']);
  assert.equal(await page.locator('#count').textContent(), '1 token');
  await message.pressSequentially('izer');
  assert.deepEqual(await islands.allTextContents(), ['token', 'izer']);
  await page.locator('#town').getByRole('button', { name: 'Token 1: token, ID 10346' }).click();
  assert.equal(await page.locator('#pieces [aria-pressed=true]').textContent(), 'token');
  await page.keyboard.press('Backspace');
  assert.deepEqual(await islands.allTextContents(), ['izer']);

  // The caret is at the start. Catch the flying key before it lands, even on a slow renderer.
  await page.evaluate(() => {
    document.addEventListener('input', () => {
      const key = [...document.querySelectorAll('kbd')].find((key) => key.textContent === '!');
      if (key?.getAnimations().length) window.destination = key.closest('button').ariaLabel;
    }, { once: true });
  });
  await page.keyboard.press('!');
  assert.deepEqual(await islands.allTextContents(), ['!', 'izer']);
  assert.equal(await page.evaluate(() => window.destination), 'Token 1: !, ID 0');
  await page.getByRole('button', { name: 'Clear message' }).click();
  assert.equal(await islands.count(), 0);
  assert.equal(await page.locator('#count').textContent(), '0 tokens');
  assert.deepEqual(complaints, []);
});

test('Token Keys finds the right text for repeated tokens and split characters', async (t) => {
  const { page, complaints } = await visit(t, example('token-keys/index.html'), { reducedMotion: 'reduce', viewport: { width: 390, height: 790 } });
  const message = page.getByRole('textbox');
  const selection = () => message.evaluate((box) => [box.selectionStart, box.selectionEnd]);
  const pieces = page.locator('#pieces button');
  await message.fill('one two two three four five six');
  assert.equal(await page.locator('#count').textContent(), '7 tokens');
  assert.deepEqual(await pieces.allTextContents(), ['·six']);
  await page.getByRole('button', { name: 'Previous islands' }).click();
  assert.deepEqual(await pieces.allTextContents(), ['one', '·two', '·two', '·three', '·four', '·five']);

  // Tabbing across the islands should also reveal the matching key in the scrolling strip.
  await page.locator('#town .island').nth(4).focus();
  await page.keyboard.press('Tab');
  assert.ok(await pieces.last().evaluate((key) => {
    const box = key.getBoundingClientRect();
    const strip = key.parentElement.getBoundingClientRect();
    return box.left >= strip.left && box.right <= strip.right && getComputedStyle(key).outlineStyle !== 'none';
  }), 'the last key should be visible and outlined');

  await page.locator('#pieces').getByRole('button', { name: 'Token 3: ·two, ID 1920' }).click();
  assert.deepEqual(await selection(), [7, 11]);
  await message.fill('a 🐸!');
  assert.deepEqual(await pieces.allTextContents(), ['a', '20 F0 9F', '90', 'B8', '!']);
  await pieces.nth(2).click();
  assert.deepEqual(await selection(), [2, 4]);
  assert.deepEqual(complaints, []);
});

test('Footprint follows a file from the size ranking to its folder and back', async (t) => {
  const { page, complaints } = await visit(t, example('footprint/index.html'), { locale: 'en-US', hasTouch: true, viewport: { width: 390, height: 812 } });
  const selected = page.locator('#selection');
  const folder = page.locator('#path bdi');
  assert.equal(await folder.textContent(), 'townlet');
  await page.locator('#picker').setInputFiles(fileURLToPath(example('footprint/')));
  await folder.filter({ hasText: 'footprint' }).waitFor();
  await page.getByRole('button', { name: 'Largest files' }).tap();
  await page.locator('.entry[title="dist/plots.js"]').tap();
  assert.equal(await selected.locator('bdi').textContent(), 'dist/plots.js');
  await page.getByRole('button', { name: 'Show containing folder' }).tap();
  assert.equal(await folder.textContent(), 'dist');
  // The shaded side of the column should pick the same file as its top in plan view.
  const bar = await page.locator('.block').boundingBox();
  await page.touchscreen.tap(bar.x + bar.width / 2, bar.y + bar.height * .8);
  assert.equal(await selected.locator('bdi').textContent(), 'plots.js');
  await page.getByRole('button', { name: 'Clear selection' }).tap();
  assert.ok(await selected.isHidden());
  await page.getByRole('button', { name: '2D' }).tap();
  await page.locator('.block .roof').tap();
  const { size } = await stat(new URL(example('footprint/dist/plots.js')));
  assert.equal(await selected.locator('bdi').textContent(), 'plots.js');
  assert.equal(await selected.locator('p').textContent(), `${size.toLocaleString('en-US')} bytes · 100% of folder`);
  await page.keyboard.press('Escape');
  assert.ok(await selected.isHidden());
  await page.keyboard.press('Escape');
  assert.equal(await folder.textContent(), 'footprint');
  await page.getByRole('button', { name: 'Load sample' }).tap();
  assert.equal(await folder.textContent(), 'townlet');
  assert.deepEqual(complaints, []);
});

function tone(seconds) {
  // A4, then A5, at one quarter of full scale. Adding the two channels would give silence.
  const rate = 44100;
  const wav = Buffer.alloc(44 + seconds * rate * 4);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  for (let i = 0; i < seconds * rate; i++) {
    const sample = Math.round(8192 * Math.sin(2 * Math.PI * (i < rate ? 440 : 880) * i / rate));
    wav.writeInt16LE(sample, 44 + i * 4);
    wav.writeInt16LE(-sample, 46 + i * 4);
  }
  return wav;
}

test('live changes sound once after a gesture, even with the town off screen and still', async (t) => {
  const { page, complaints } = await visit(t, 'about:blank', { reducedMotion: 'reduce' });
  // Navigate to a fresh document: injecting a script with Playwright counts as user activation.
  await page.route('https://town.test/', (route) => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><button>Start</button><div id="town" style="margin-top:200vh"></div><script src="townlet.js"></script>',
  }));
  await page.route('https://town.test/townlet.js', (route) => route.fulfill({ path: 'dist/townlet.js' }));
  const clip = (seconds) => `data:audio/wav;base64,${tone(seconds).toString('base64')}`;
  const sounds = { waiting: clip(0.1), failed: clip(0.2), done: clip(0.3), down: clip(0.4) };
  // Identify the clips by their decoded lengths as the browser starts playing them.
  await page.addInitScript((sounds) => {
    window.heard = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function () {
      start.call(this);
      heard.push(Math.round(this.buffer.duration * 1000));
    };
    addEventListener('DOMContentLoaded', () => { window.town = Townlet.createTown('#town', { sounds }); });
    window.change = (state, id = 'api') => town.apply({ type: 'place', id, state });
  }, sounds);
  await page.goto('https://town.test/');
  await page.waitForTimeout(1100); // past the catch-up window
  await page.evaluate(() => change('failed'));
  await page.getByRole('button', { name: 'Start' }).click();
  await page.evaluate(() => {
    town.set([{ id: 'api', state: 'waiting' }]); // first snapshot
    change('waiting', 'login');
    change('working', 'login'); // answered before the clip could play
    change('waiting');
    town.apply({ type: 'place', id: 'api', progress: 0.6 });
    change('failed');
  });
  await page.waitForFunction(() => heard.includes(200));
  await page.evaluate(() => town.set([{ id: 'db', state: 'failed' }, { id: 'api', state: 'waiting' }]));
  await page.waitForFunction(() => heard.includes(100));
  await page.evaluate(() => change('down', 'db'));
  await page.waitForFunction(() => heard.includes(400));
  await page.evaluate(() => town.apply({ type: 'gone', id: 'api', state: 'done' }));
  await page.waitForFunction(() => heard.includes(300));
  assert.deepEqual(await page.evaluate(() => heard), [200, 100, 400, 300]);
  assert.deepEqual(complaints, []);
});

test('Overtone measures both channels before and after listening to a frequency band', async (t) => {
  const { page, complaints } = await visit(t, example('overtone/index.html'));
  await page.getByRole('button', { name: 'Spectrum', exact: true }).click();
  await page.locator('#picker').setInputFiles({ name: 'octave.wav', mimeType: 'audio/wav', buffer: tone(3) });
  await page.getByText('octave.wav').waitFor();
  const pitch = async () => Number(await page.locator('#hz').textContent());
  assert.ok(Math.abs(await pitch() - 440) < 0.2);
  assert.equal(await page.locator('#note').textContent(), 'A4');
  const db = Number((await page.locator('#db').textContent()).replace('−', '-'));
  assert.ok(Math.abs(db + 12.04) < 0.3, `measured ${db} dBFS`);
  const seek = page.getByRole('slider', { name: 'Seek' });
  await seek.press('ArrowRight');
  await seek.press('ArrowRight');
  const band = page.getByRole('slider', { name: 'Frequency' });
  await band.press('Home');
  assert.equal(await band.getAttribute('aria-valuetext'), '20.0 Hz');
  await page.keyboard.down('Enter');
  await page.getByRole('button', { name: 'Pause' }).waitFor();
  await page.keyboard.up('Enter');
  assert.equal(await seek.inputValue(), '2');
  assert.equal(await page.locator('#note').textContent(), 'A5');
  assert.ok(Math.abs(await pitch() - 880) < 0.2);
  await page.getByRole('button', { name: 'Load sample' }).click();
  await page.getByText('Split Light', { exact: true }).waitFor();
  assert.equal(await seek.getAttribute('max'), '32');
  assert.equal(await page.getByRole('button', { name: 'Loop' }).getAttribute('aria-pressed'), 'true');
  assert.ok(await pitch() > 20);
  assert.equal(await seek.inputValue(), '0');
  assert.deepEqual(complaints, []);
});

test('what shines at night does so in its own colour', async (t) => {
  const { page, complaints } = await visit(t, example('script-tag.html'));
  /** How much of the picture a large lamp in the middle of town fills with a colour. */
  const share = (look, night, wanted) => page.evaluate(({ look, night, wanted }) => {
    const parts = { landmark: (kit) => kit.ball(look.color ?? 'wall', 3, [0, 3, 0], look) };
    const lamps = Townlet.createTown('#town', { mode: 'night', world: Townlet.defineWorld({ id: 'lamps', night, parts }) });
    lamps.set([]);
    lamps.advance(1);
    const canvas = [...document.querySelectorAll('.townlet')].at(-1).shadowRoot.querySelector('canvas');
    const context = Object.assign(document.createElement('canvas'), { width: 160, height: 90 }).getContext('2d');
    context.drawImage(canvas, 0, 0, 160, 90);
    const { data } = context.getImageData(0, 0, 160, 90);
    lamps.destroy();
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (wanted.every((v, k) => Math.abs(v - data[i + k]) < 12)) count++;
    return count / (data.length / 4);
  }, { look, night, wanted });
  const red = [224, 32, 32];
  assert.ok((await share({ color: '#e02020', glow: 1 }, {}, red)) > 0.02, 'a glowing piece');
  assert.ok((await share({ lit: '#e02020' }, {}, red)) > 0.02, 'a piece that lights up in a colour of its own');
  assert.ok((await share({ lit: true }, { light: '#e02020' }, red)) > 0.02, 'a lamp in a night with other lights');
  assert.deepEqual(complaints, []);
});

test('pulses on a grid are thin lines, also without a graphics card', async (t) => {
  // A graphics card can hide a division by zero in the shader. What Chromium draws with when there is none does not.
  const software = await chromium.launch({ channel: 'chromium', args: ['--use-angle=swiftshader'] });
  t.after(() => software.close());
  const page = await software.newPage();
  await page.setContent('<div id="town" style="height: 100vh"></div>');
  await page.addScriptTag({ path: fileURLToPath(new URL('../../dist/townlet.js', import.meta.url)) });
  const share = await page.evaluate(() => {
    const world = Townlet.defineWorld({ id: 'grid', around: 'grid', day: { foam: '#ff00ff' } });
    Townlet.createTown('#town', { mode: 'day', world }).advance(1);
    const canvas = document.querySelector('.townlet').shadowRoot.querySelector('canvas');
    const { width, height } = canvas;
    const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d');
    context.drawImage(canvas, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (Math.min(data[i], data[i + 2]) - data[i + 1] > 60) count++;
    return count / (width * height);
  });
  assert.ok(share > 0 && share < 0.002, `the pulses fill ${(share * 100).toFixed(2)}% of the picture`);
});

test('the board writes numbers the way the visitor does', async (t) => {
  const { page, complaints } = await visit(t, example('script-tag.html'), { locale: 'de-DE' });
  await page.evaluate(() => town.apply([
    { type: 'stat', id: 'cost', value: 1234.5, format: 'EUR' },
    { type: 'stat', id: 'teams', value: { Web: 21, Data: 5, Mobile: 4, Platform: 3 } },
  ]));
  await page.locator('.bars li').first().waitFor();
  assert.equal(await page.locator('.figure strong').getAttribute('aria-label'), '1.234,50\u00a0€');
  assert.deepEqual(await page.locator('.bars b').allTextContents(), ['64\u00a0%', '15\u00a0%', '12\u00a0%', '9\u00a0%']);
  assert.deepEqual(complaints, []);
});

test('the digits of a number stand in one line', async (t) => {
  const { page, complaints } = await visit(t, example('script-tag.html'), { viewport: { width: 700, height: 800 } });
  const send = (value) => page.evaluate((value) => {
    town.apply({ type: 'stat', id: 'all', value });
    town.advance(2);
  }, value);
  /** How many pixels there are between the highest and the lowest foot of ten digits. */
  const spread = async () => {
    const { width, data } = await pixels(page.locator('.figure strong'));
    // A digit that is not there at all has no foot, and then there is no answer either.
    const feet = Array(10).fill(NaN);
    for (let i = 0; i < data.length / 4; i++) if (data[i * 4] > 150) feet[Math.floor(((i % width) / width) * 10)] = Math.floor(i / width);
    return Math.max(...feet) - Math.min(...feet);
  };
  await send('0123456789');
  await page.setViewportSize({ width: 1400, height: 800 });
  assert.ok((await spread()) < 3, 'the digits slide when the town gets another size');

  // Safari 26 makes every line a whole number of pixels high. The browsers here do not, so this does it for them.
  await page.locator('.digit span').evaluateAll((strips) => {
    for (const strip of strips) strip.style.lineHeight = `${Math.floor(parseFloat(getComputedStyle(strip).lineHeight))}px`;
  });
  assert.ok((await spread()) < 3, 'the digits climb when lines are whole pixels');
  await send('9876543210');
  assert.ok((await spread()) < 3, 'the digits climb after a change');
  assert.deepEqual(complaints, []);
});

test('the figures on the board keep to their own cells', async (t) => {
  const { page, complaints } = await visit(t, example('script-tag.html'));
  const send = (cost) => page.evaluate((cost) => {
    town.apply([
      { type: 'stat', id: 'builds', label: 'Builds working', value: 12, history: [7, 9, 12] },
      { type: 'stat', id: 'requests', label: 'Requests a minute to all of our services together, over the last 6 hours', value: 1240000, format: 'compact', history: [4e5, 9e5, 1240000] },
      { type: 'stat', id: 'cost', label: 'Cost', value: cost, format: 'USD', history: [cost / 4, cost / 2, cost] },
      { type: 'stat', id: 'shipped', label: 'Shipped today', value: 14, history: [9, 11, 14] },
      { type: 'stat', id: 'teams', label: 'Who is busy', value: { Web: 9, Data: 4 } },
    ]);
    town.advance(0.1);
  }, cost);
  for (const cost of [9.5, 1234.5]) {
    await send(cost);
    for (const width of [320, 390, 761, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      const outside = await page.locator('.figures > div').evaluateAll((cells) => cells.flatMap((cell) => {
        const { left, right } = cell.getBoundingClientRect();
        // WebKit draws a chart that has no width at full size, so its line tells more than its box.
        return [...cell.querySelectorAll('h3, strong span, em, path')].filter((part) => {
          const box = part.getBoundingClientRect();
          return box.width && (box.left < left || box.right > Math.min(right, innerWidth));
        }).map((part) => part.textContent || part.tagName);
      }));
      assert.deepEqual(outside, [], `$${cost} at ${width} pixels wide`);
    }
  }
  assert.deepEqual(complaints, []);
});

test('live.js sends a town that is there at once', async (t) => {
  const { page, complaints } = await visit(t, await start(t, 'examples/live.js'));
  await label(page, 'Old Town', 'done').waitFor();
  await page.getByText('Shipped today').waitFor();
  assert.ok((await page.locator('.label').count()) > 8);
  assert.deepEqual(complaints, []);
});

test('live.html puts every place back on its own plot after a reload', async (t) => {
  const { url, send, close } = await serve(0);
  t.after(close);
  for (const id of ['a', 'b', 'c', 'd']) send({ type: 'place', id, name: `Place ${id}` });
  const { page, complaints } = await visit(t, url, { reducedMotion: 'reduce' });
  await label(page, 'Place b').waitFor();
  send({ type: 'gone', id: 'b' });
  await label(page, 'Place b').waitFor({ state: 'detached' });
  // The newcomer takes the gap. Without a memory, a reload would hand out the plots in another order.
  send({ type: 'place', id: 'e', name: 'Place e' });
  const names = ['Place a', 'Place c', 'Place d', 'Place e'];
  const before = await spots(page, ...names);
  await page.reload();
  const after = await spots(page, ...names);
  before.forEach(({ x, y }, i) => assert.ok(Math.hypot(x - after[i].x, y - after[i].y) < 3, `${names[i]} moved`));
  assert.deepEqual(complaints, []);
});

test('ci.js turns runs into places and their jobs into a crew', async (t) => {
  const run = (id, status, conclusion, minutes) => ({
    id, status, conclusion, name: `Run ${id}`, display_title: 'Fix a typo', html_url: `https://example.com/${id}`, actor: { login: 'ada' },
    head_branch: 'main', head_sha: 'abcdef1234567', event: 'push', updated_at: new Date(Date.now() - minutes * 60000).toISOString(),
  });
  const answers = {
    '/repos/some/thing/actions/runs?per_page=30': { workflow_runs: [run(1, 'in_progress', null, 1), run(2, 'completed', 'failure', 5), run(3, 'completed', 'success', 9), run(4, 'completed', 'success', 600)] },
    '/repos/some/thing/actions/runs/1/jobs?per_page=30': { jobs: [{ id: 11, name: 'lint', status: 'completed' }, { id: 12, name: 'test', status: 'in_progress' }] },
  };
  const github = createServer((request, response) => {
    const answer = request.headers.authorization === 'Bearer secret' && answers[request.url];
    response.writeHead(answer ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(answer || {}));
  }).listen(0);
  t.after(() => github.close());
  await once(github, 'listening');

  const url = await start(t, 'examples/ci.js', ['some/thing'], { GITHUB_TOKEN: 'secret', GITHUB_API: `http://localhost:${github.address().port}` });
  const { page, complaints } = await visit(t, url);
  await label(page, 'Run 1', 'Working').waitFor();
  await label(page, 'Run 2', 'Failed').waitFor();
  await label(page, 'Run 3', 'Done').waitFor();
  assert.equal(await label(page, 'Run 4').count(), 0, 'an old run is still there');
  await label(page, 'Run 1').click();
  await page.locator('.details li li', { hasText: 'lint' }).waitFor();
  await page.locator('.details li li', { hasText: 'test' }).waitFor();
  assert.deepEqual(complaints, []);
});
