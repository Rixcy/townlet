import assert from 'node:assert/strict';
import test from 'node:test';
import { listen } from '../src/feed.js';

globalThis.location ??= /** @type {any} */ ({ href: 'http://town.test/' });

const json = (text) => new Response(text, { headers: { 'content-type': 'application/json' } });
/** A stream that says something and then drops. */
const stream = (text) => new Response(text, { headers: { 'content-type': 'text/event-stream' } });

/**
 * Listens to an address that gives these answers, one a call; 'down' is no answer at all. Time only
 * passes when the test says so.
 */
async function call(t, ...answers) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const heard = [];
  const calls = [];
  t.mock.method(globalThis, 'fetch', async () => {
    calls.push(Date.now());
    const answer = answers.shift() ?? 'down';
    if (answer === 'down') throw new TypeError('no line');
    return answer;
  });
  const hangUp = listen('/feed', { onOpen: () => heard.push('open'), onMessage: (text) => heard.push(text) });
  /** @param {number} seconds */
  const pass = async (seconds) => {
    for (let i = 0; i <= seconds * 10; i++) {
      for (let k = 0; k < 6; k++) await new Promise(setImmediate);
      if (i < seconds * 10) t.mock.timers.tick(100);
    }
  };
  await pass(0);
  return { heard, calls, pass, hangUp };
}

test('plain JSON is asked for again and again, and only the first answer counts as catching up', async (t) => {
  const { heard, calls, pass, hangUp } = await call(t, json('one'), json('two'), json('three'));
  await pass(9);
  assert.deepEqual(heard, ['open', 'one', 'two']);
  assert.equal(calls[1] - calls[0], 5000);
  hangUp();
  await pass(60);
  assert.equal(calls.length, 2, 'it kept asking after it was told to stop');
});

test('a line that drops is picked up again, and what was missed counts as catching up', async (t) => {
  const { heard, pass, hangUp } = await call(t, stream('data: one\n\n'), stream('data: two\n\n'));
  await pass(1.5);
  assert.deepEqual(heard, ['open', 'one', 'open', 'two']);
  hangUp();
});

test('it waits longer each time nobody answers, but never gives up', async (t) => {
  const { heard, calls, pass, hangUp } = await call(t, 'down', new Response('', { status: 503 }));
  await pass(300);
  const waits = calls.slice(1).map((at, i) => at - calls[i]);
  assert.deepEqual(heard, []);
  assert.ok(waits[0] <= 1300 && waits[3] > waits[0] * 3, `${waits}`);
  assert.ok(Math.max(...waits) <= 36100 && calls.length > 9, `${waits}`);
  hangUp();
});
