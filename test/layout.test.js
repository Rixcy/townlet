import assert from 'node:assert/strict';
import test from 'node:test';
import { distanceTo, Layout, SHAPES } from '../src/layout.js';
import { randomFrom } from '../src/random.js';

const shapes = /** @type {(keyof typeof SHAPES)[]} */ (Object.keys(SHAPES));

/** Places come and go at random. Calls `check` after every step with who should be where. */
function churn(shape, steps, check) {
  const layout = new Layout(shape);
  const random = randomFrom(`churn ${shape}`);
  /** @type {Map<string, number>} */
  const homes = new Map();
  for (let i = 0; i < steps; i++) {
    if (random() < 0.56 || !homes.size) {
      const id = `place ${i}`;
      homes.set(id, layout.take(id));
    } else {
      const id = [...homes.keys()][Math.floor(random() * homes.size)];
      homes.delete(id);
      layout.release(id);
    }
    check(layout, homes);
  }
}

test('a place never moves while it stands, whatever happens around it', () => {
  for (const shape of shapes) {
    churn(shape, 400, (layout, homes) => {
      for (const [id, plot] of homes) assert.equal(layout.plotOf(id), plot);
      assert.equal(new Set(homes.values()).size, homes.size, 'two places share a plot');
      assert.ok(![...homes.values()].includes(0), 'someone lives in the middle of town');
    });
  }
});

test('the town grows from the middle and fills its gaps first', () => {
  for (const shape of shapes) {
    const layout = new Layout(shape);
    for (let i = 1; i <= 30; i++) assert.equal(layout.take(`p${i}`), i);
    layout.release('p4');
    layout.release('p11');
    assert.equal(layout.take('new'), 4);
    assert.equal(layout.take('newer'), 11);
    assert.equal(layout.take('newest'), 31);
  }
});

test('a full town says so instead of stacking places', () => {
  const layout = new Layout();
  const plots = Array.from({ length: 300 }, (_, i) => layout.take(`p${i}`));
  const found = plots.filter((plot) => plot !== undefined);
  assert.equal(new Set(found).size, found.length);
  assert.ok(found.length > 200 && plots.at(-1) === undefined);
  layout.release('p7');
  assert.equal(layout.take('late'), plots[7]);
});

test('after a reload everyone is back on their own plot, even when others come first', () => {
  const before = new Layout();
  for (const id of ['a', 'b', 'c', 'd']) before.take(id);
  before.release('b');
  const saved = JSON.parse(JSON.stringify(before.save()));

  const after = new Layout();
  after.restore(saved);
  assert.equal(after.used.length, 1, 'plots that are kept free are not in use yet');
  assert.equal(after.take('new'), 2, 'a newcomer takes the gap, not a plot that is kept');
  for (const id of ['d', 'a', 'c']) assert.equal(after.take(id), saved[id]);

  const forgetful = new Layout();
  forgetful.restore(saved);
  forgetful.forget();
  assert.equal(forgetful.take('new'), 1);
});

test('what cannot be a saved town is ignored', () => {
  for (const nonsense of [null, 7, 'x', [], { a: 0 }, { a: -1 }, { a: 1.5 }, { a: '3' }, { a: 99999 }]) {
    const layout = new Layout();
    layout.restore(nonsense);
    assert.equal(layout.take('a'), 1);
  }
  const twice = new Layout();
  twice.restore({ a: 3, b: 3 });
  assert.notEqual(twice.take('a'), twice.take('b'));
});

test('there is land under every place and under every bridge, and no two plots touch', () => {
  for (const shape of shapes) {
    churn(shape, 120, (layout, homes) => {
      const land = new Set(layout.land().map((cell) => cell.index));
      for (const plot of homes.values()) assert.ok(land.has(plot));
      for (const [from, to] of layout.bridges()) assert.ok(land.has(from) && land.has(to.index));
    });
    const { outline } = SHAPES[shape];
    const layout = new Layout(shape);
    const edge = distanceTo(outline);
    const middle = layout.cell(0);
    for (const other of layout.around(middle)) {
      const near = outline.map(([x, z]) => edge(x + other.x - middle.x, z + other.z - middle.z));
      assert.ok(Math.min(...near) > 1, `${shape} plots are ${Math.min(...near).toFixed(2)} apart`);
    }
  }
});

test('every place can be reached over the bridges from the middle of town', () => {
  for (const shape of shapes) {
    churn(shape, 120, (layout, homes) => {
      const bridges = layout.bridges();
      for (let plot of homes.values()) {
        for (let steps = 0; plot !== 0; steps++) {
          assert.ok(steps < 40, 'a road that never arrives');
          plot = bridges.get(plot)?.index ?? assert.fail('a place without a bridge');
        }
      }
    });
  }
});

test('the clearing crew never crosses a plot or a bridge', () => {
  for (const shape of shapes) {
    const layout = new Layout(shape);
    for (let i = 0; i < 26; i++) layout.take(`p${i}`);
    for (const i of [2, 5, 9, 17]) layout.release(`p${i}`);
    const edge = distanceTo(SHAPES[shape].outline);
    const land = layout.land();
    const bridges = [...layout.bridges()].map(([from, to]) => [layout.cell(from), to]);
    const homes = layout.used.filter((cell) => cell.index);
    for (const target of homes) {
      for (const from of [undefined, homes[0], homes.at(-1)]) {
        const way = layout.way(target, from);
        const [end, front] = [way.at(-1) ?? [], layout.frontOf(target)];
        assert.ok(Math.hypot(end[0] - front[0], end[1] - front[1]) < 0.001, `${shape}: the way to ${target.index} ends elsewhere`);
        for (let i = 1; i < way.length; i++) {
          const [[ax, az], [bx, bz]] = [way[i - 1], way[i]];
          for (let share = 0; share <= 1; share += 0.1) {
            const [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
            for (const cell of land) assert.ok(edge(x - cell.x, z - cell.z) > 0.5, `${shape}: the way to ${target.index} cuts plot ${cell.index}`);
          }
          for (const [a, b] of bridges) {
            const [mx, mz] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
            const length = Math.hypot(bx - ax, bz - az) || 1;
            const along = Math.min(1, Math.max(0, ((mx - ax) * (bx - ax) + (mz - az) * (bz - az)) / length ** 2));
            assert.ok(Math.hypot(ax + (bx - ax) * along - mx, az + (bz - az) * along - mz) > 1, `${shape}: the way to ${target.index} runs into a bridge`);
          }
        }
      }
    }
  }
});
