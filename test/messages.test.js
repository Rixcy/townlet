import assert from 'node:assert/strict';
import test from 'node:test';
import { messageReader } from '../src/feed.js';
import { Ledger } from '../src/ledger.js';
import { readMessages } from '../src/messages.js';
import { mergeRules } from '../src/rules.js';
import { busyDay, simulate } from '../src/simulator.js';

const ledgerWith = (...inputs) => {
  const ledger = new Ledger(mergeRules(), () => 1000);
  for (const input of inputs) ledger.apply(readMessages(input).messages);
  return ledger;
};

test('nothing that comes in can throw', () => {
  const circular = {};
  circular.self = circular;
  const nonsense = [
    undefined, null, 0, NaN, '', 'not json', '{"type":', '[]', [], {}, circular, () => {}, Symbol('x'),
    { type: 'place' }, { type: 'place', id: {} }, { type: 'gone' }, { type: 'stat', id: 'a' }, { type: 'stat', id: 'a', value: {} },
    { type: 'news' }, { type: 'toString' }, { type: '__proto__' }, { type: 'town', places: 'all of them' }, { type: 'town', places: [null, 3, {}] },
    { type: 'place', id: 'a', crew: 'Ada', facts: 7, progress: 'half', state: {}, name: ['x'], link: 3 },
    { type: 'place', id: 'b', crew: [null, {}, [], 'Ada', { name: 7 }], facts: { deep: {} } },
  ];
  for (const input of nonsense) assert.doesNotThrow(() => ledgerWith(input));
});

test('a message that makes no sense says why, and the ones beside it still count', () => {
  const { messages, problems } = readMessages([{ type: 'place', id: 'api' }, { type: 'plaec', id: 'typo' }, { type: 'place' }]);
  assert.deepEqual(messages.map(({ id }) => id), ['api']);
  assert.deepEqual(problems, ['there is no message of type "plaec"', 'a place needs an id']);
});

test('a place keeps what a later message leaves out', () => {
  const { places } = ledgerWith(
    { type: 'place', id: 'api', name: 'Checkout', state: 'working', progress: 0.4, note: 'Adding tests', crew: ['Ada', 'Lin'], unknown: true },
    { type: 'place', id: 'api', state: 'reviewing' },
  );
  const { name, state, progress, note, crew } = places.get('api');
  assert.deepEqual({ name, state, progress, note, crew: crew.map((member) => member.name) }, { name: 'Checkout', state: 'reviewing', progress: 0.4, note: 'Adding tests', crew: ['Ada', 'Lin'] });
  assert.equal('unknown' in places.get('api'), false);
});

test('null and an empty text take a value away', () => {
  const { places } = ledgerWith({ type: 'place', id: 'api', progress: 0.4, note: 'Almost' }, { type: 'place', id: 'api', progress: null, note: '' });
  assert.equal(places.get('api').progress, undefined);
  assert.equal(places.get('api').note, '');
});

test('a list of places replaces the whole town', () => {
  const { places } = ledgerWith({ type: 'town', places: [{ id: 'a' }, { id: 'b' }] }, { type: 'town', places: [{ id: 'b' }, { id: 'c' }] });
  assert.deepEqual([...places.keys()].sort(), ['b', 'c']);
  // Without a list of places, only the numbers are new.
  assert.equal(ledgerWith({ type: 'town', places: [{ id: 'a' }] }, { type: 'town', stats: [{ id: 'n', value: 1 }] }).places.size, 1);
});

test('progress outside its range is brought back in, and a hall grows with it', () => {
  const levels = [-3, 0, 0.21, 0.5, 0.99, 1, 40].map((progress) => ledgerWith({ type: 'place', id: 'a', state: 'working', progress }).places.get('a').level);
  assert.deepEqual(levels, [1, 1, 2, 3, 5, 5, 5]);
});

test('a state that nobody described still works, whatever it is called', () => {
  const words = { deploying: 'Deploying', in_progress: 'In progress', constructor: 'Constructor', ['__proto__']: 'Proto', ___: '___' };
  for (const [state, label] of Object.entries(words)) {
    const { rule } = ledgerWith({ type: 'place', id: 'a', state }).places.get('a');
    assert.deepEqual([rule.label, rule.shows], [label, ['hall', 'works']]);
  }
});

test('states of your own borrow from the ones there are', () => {
  const rules = mergeRules({ down: { like: 'waiting', label: 'Down' }, working: { label: 'Building' }, odd: { color: '#123456' } });
  assert.deepEqual([rules.down.label, rules.down.crew, rules.down.shows], ['Down', 'wait', ['hall', 'signal']]);
  assert.deepEqual([rules.working.label, rules.working.crew], ['Building', 'build']);
  assert.deepEqual([rules.odd.label, rules.odd.color, rules.odd.crew], ['Odd', '#123456', 'build']);
});

test('only a link that leads to a page is kept', () => {
  const linkOf = (link) => ledgerWith({ type: 'place', id: 'a', link }).places.get('a').link;
  assert.equal(linkOf('https://example.com/1'), 'https://example.com/1');
  assert.equal(linkOf('/runs/1'), '/runs/1');
  assert.equal(linkOf('javascript:alert(1)'), undefined);
  assert.equal(linkOf('data:text/html,hi'), undefined);
});

test('two crew members with the same name are two people', () => {
  const { crew } = ledgerWith({ type: 'place', id: 'a', crew: ['Ada', 'Ada', { id: 'x', name: 'Lin', state: 'resting' }] }).places.get('a');
  assert.equal(new Set(crew.map(({ id }) => id)).size, 3);
  assert.deepEqual(crew.map(({ awake }) => awake), [true, true, false]);
});

test('a place that finishes is counted once, even when it is gone right after', () => {
  const ledger = ledgerWith({ type: 'place', id: 'a', state: 'done' }, { type: 'gone', id: 'a', state: 'done' }, { type: 'gone', id: 'b', name: 'Never seen', state: 'done' }, { type: 'gone', id: 'c' });
  assert.equal(ledger.done, 2);
  assert.deepEqual(ledger.keepsakes.map(({ name }) => name), ['Never seen', 'a']);
});

test('a number collects its own history, unless it comes with one', () => {
  const ledger = ledgerWith({ type: 'stat', id: 'n', label: 'Open', value: 3 }, { type: 'stat', id: 'n', value: 3 }, { type: 'stat', id: 'n', value: 5 });
  assert.deepEqual(ledger.stats.get('n'), { id: 'n', label: 'Open', value: 5, format: 'number', history: [3, 5] });
  ledger.apply(readMessages({ type: 'stat', id: 'n', value: 9, history: [1, 'x', 2] }).messages);
  assert.deepEqual(ledger.stats.get('n').history, [1, 2]);
});

test('a change says which places look different, and nothing else', () => {
  const ledger = ledgerWith({ type: 'place', id: 'a', state: 'working', crew: ['Ada'] });
  const changes = (message) => [...ledger.apply(readMessages(message).messages)];
  assert.deepEqual(changes({ type: 'place', id: 'a', note: 'Something else' }), []);
  assert.deepEqual(changes({ type: 'place', id: 'a', crew: ['Ada', 'Lin'] }), [['a', 'working']]);
  assert.deepEqual(changes({ type: 'gone', id: 'nobody' }), []);
  assert.deepEqual(changes({ type: 'gone', id: 'a', state: 'done' }), [['a', 'done']]);
});

test('a stream is cut into messages wherever it breaks', () => {
  const stream = 'retry: 1000\n\ndata: {"type":"news","text":"one"}\n\n: still here\r\n\r\nevent: x\ndata: {"type":"news",\ndata: "text":"two"}\n\n{"type":"news","text":"three"}\n{"type":"news","text":"four"}\n';
  const expected = ['one', 'two', 'three', 'four'];
  const textsOf = (parts) => parts.map((part) => JSON.parse(part).text);
  for (let size = 1; size < stream.length; size += 1) {
    const read = messageReader();
    const parts = [];
    for (let at = 0; at < stream.length; at += size) parts.push(...read(stream.slice(at, at + size)));
    assert.deepEqual(textsOf(parts), expected, `cut every ${size} characters`);
  }
});

test('presets change the crowd and pace, and a stopped stream stays stopped', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const [quiet, normal, busy] = ['quiet', undefined, 'busy'].map((preset) => {
    const heard = [];
    const stop = simulate({ apply: (message) => heard.push(message) }, preset);
    const { places } = heard.find(({ type }) => type === 'town');
    heard.length = 0;
    return { stop, places, heard };
  });
  assert.ok(quiet.places.length < normal.places.length && normal.places.length < busy.places.length);
  t.mock.timers.tick(1200);
  assert.ok(busy.heard.length);
  assert.equal(normal.heard.length + quiet.heard.length, 0);
  busy.stop();
  busy.heard.length = 0;
  t.mock.timers.tick(6000);
  assert.ok(quiet.heard.length && normal.heard.length);
  assert.equal(busy.heard.length, 0);
});

test('a custom day uses just the supplied names and crew and speed only changes the wait', () => {
  const options = { preset: 'busy', names: ['Web', 'API', 'Docs'], crew: ['Kit'], seed: 'friday' };
  const fast = busyDay(options);
  const slow = busyDay({ ...options, speed: 1 });
  for (let i = 0; i < 500; i++) {
    const { wait, message } = fast.next().value;
    const other = slow.next().value;
    assert.deepEqual(message, other.message);
    assert.equal(wait, other.wait / 3);
    if (message.type === 'town') assert.equal(message.places.length, 3);
    for (const place of message.places ?? (message.type === 'place' ? [message] : [])) {
      assert.ok(options.names.includes(place.name));
      assert.deepEqual(place.crew.map(({ name }) => name), ['Kit']);
    }
  }
  for (const invalid of ['typo', { names: [] }, { size: Infinity }, { speed: 0 }]) {
    assert.throws(() => busyDay(invalid).next(), /Townlet/);
  }
});

test('a snapshot round-trips as JSON and editing it leaves the town alone', () => {
  const ledger = ledgerWith(
    { type: 'place', id: 'a', name: 'Shop', crew: [{ name: 'Lin', state: 'resting' }], facts: { Team: 'Web' } },
    { type: 'place', id: 'a', progress: 0.6 },
    { type: 'stat', id: 'teams', value: { Web: 3, Data: 2 } },
    { type: 'stat', id: 'cost', value: 5, format: 'USD', history: [2, 5] },
    { type: 'news', text: 'Ready to go', state: 'ready', place: 'a' },
  );
  const copy = ledger.snapshot();
  const { messages, problems } = readMessages(JSON.stringify(copy));
  assert.deepEqual(problems, []);
  const restored = ledgerWith();
  restored.apply(messages, true);
  assert.deepEqual(restored.snapshot(), copy);
  assert.deepEqual(copy.stats[0].value, { Web: 3, Data: 2 });
  assert.deepEqual(copy.news.map(({ text }) => text), ['working', 'Ready to go']);
  assert.equal(copy.news[1].place, 'a');
  copy.places[0].crew[0].name = 'Ada';
  copy.places[0].facts.Team = 'Sales';
  copy.stats[1].history.push(9);
  assert.deepEqual(ledger.snapshot(), restored.snapshot());
});

test('a made-up day is the same every time and makes sense from start to end', () => {
  const play = (seed) => {
    const day = busyDay({ seed, size: 20 });
    const ledger = new Ledger(mergeRules(), () => 0);
    const sizes = [];
    const seen = [];
    for (let i = 0; i < 4000; i++) {
      const { message } = day.next().value;
      const { messages, problems } = readMessages(message);
      assert.deepEqual(problems, []);
      ledger.apply(messages);
      if (ledger.places.size) sizes.push(ledger.places.size);
      if (message.id === 'shipped') assert.equal(message.value, ledger.done, 'the board and the town disagree');
      if (message.history) assert.ok(Math.min(...message.history) >= 0, `${message.label} was below zero on ${seed}`);
      seen.push(JSON.stringify(message));
    }
    return { ledger, sizes, seen: seen.join('\n') };
  };
  const { ledger, sizes, seen } = play('monday');
  assert.ok(Math.min(...sizes) >= 12 && Math.max(...sizes) <= 20, `${Math.min(...sizes)} to ${Math.max(...sizes)} places`);
  assert.ok(ledger.done > 50);
  assert.equal(play('monday').seen, seen);
  assert.notEqual(play('saturday').seen, seen);
});
