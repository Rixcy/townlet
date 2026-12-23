import assert from 'node:assert/strict';
import test from 'node:test';
import { Queue } from '../src/queue.js';

/** A queue that writes down what it does. Every scene takes as long as it is told. */
function stage(seconds = 2) {
  const log = [];
  const queue = new Queue({
    play: (key) => {
      if (key.startsWith('nothing')) return null;
      return (function* () {
        log.push(`${key} starts`);
        yield seconds / 2;
        yield seconds / 2;
        log.push(`${key} ends`);
      })();
    },
    settle: (key) => log.push(`${key} settles`),
  });
  const pass = (time) => {
    for (let left = time; left > 1e-9; left -= 0.05) queue.tick(0.05);
  };
  return { queue, log, pass };
}

test('scenes play one at a time', () => {
  const { queue, log, pass } = stage();
  queue.add('a');
  queue.add('b');
  pass(20);
  assert.deepEqual(log, ['a starts', 'a ends', 'b starts', 'b ends']);
});

test('the most urgent goes first, but never cuts a scene short', () => {
  const { queue, log, pass } = stage();
  queue.add('calm', 1);
  pass(0.5);
  queue.add('later', 2);
  queue.add('help', 9);
  pass(20);
  assert.deepEqual(log.filter((line) => line.endsWith('starts')), ['calm starts', 'help starts', 'later starts']);
  assert.equal(log[1], 'calm ends');
});

test('a place that changes ten times while it waits plays once', () => {
  const { queue, log, pass } = stage();
  queue.add('first');
  pass(0.1);
  for (let i = 0; i < 10; i++) queue.add('busy', i);
  assert.equal(queue.length, 1);
  pass(20);
  assert.deepEqual(log.filter((line) => line.startsWith('busy')), ['busy starts', 'busy ends']);
});

test('a flood is not played for minutes: the least urgent simply happen', () => {
  const { queue, log, pass } = stage();
  for (let i = 0; i < 40; i++) queue.add(`p${i}`, i % 10);
  pass(0.05);
  const settled = log.filter((line) => line.endsWith('settles'));
  assert.equal(settled.length, 33);
  assert.ok(!settled.some((line) => /9 settles$/.test(line)), 'an urgent one was skipped');
  assert.ok(queue.pace > 1);
  pass(60);
  assert.equal(log.filter((line) => line.endsWith('ends')).length, 7);
  assert.equal(queue.pace, 1);
});

test('a change with nothing to see does not take a turn', () => {
  const { queue, log } = stage();
  queue.add('nothing 1', 5);
  queue.add('nothing 2', 5);
  queue.add('a');
  queue.tick(0.05);
  assert.deepEqual(log, ['a starts']);
});

test('flush ends the scene that plays and settles the rest', () => {
  const { queue, log, pass } = stage();
  queue.add('a');
  queue.add('b');
  pass(0.5);
  queue.flush();
  assert.deepEqual(log, ['a starts', 'a ends', 'b settles']);
  assert.deepEqual([queue.busy, queue.length], [false, 0]);
});
