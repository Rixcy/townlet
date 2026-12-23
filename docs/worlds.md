# Make a world

A world decides how a town looks: its colours, its shapes and its rules. Only the `id` is required. Whatever you leave out is drawn the way the default world, Cove, does it. So a world can start as five colours and grow one part at a time.

```js
import { createTown, defineWorld } from 'townlet';

const reef = defineWorld({
  id: 'reef',
  day: {
    ground: '#f2d7a6', water: '#1fa3b8', wall: '#fff3e6',
    roof: ['#ff7a6b', '#ffb84d', '#b98cff'], accent: '#ff5f8a',
  },
  air: 'bubbles',
  parts: {
    landmark(kit) {
      kit.post('rock', [1.6, 0.8, 1.2]);
      kit.dome('roof', [1.4, 1.9], [0, 0.8, 0]);
    },
  },
});

createTown('#town', { world: reef });
```

Start from [`examples/my-world.html`](../examples/my-world.html). It shows one place in every state, which is all you need to judge a world. Run `npm install` once, open the file in a browser, change its world and reload. Add `?mode=night` to see it after dark, and `?view=2d` to see it from above.

## Colours

`ground`, `water`, `wall`, `roof` and `accent` are enough. Townlet makes the others from those five, and the night from the day. Name any of these to choose it yourself:

| Colours | What they paint |
| --- | --- |
| `meadow` `soil` `rock` `sand` `path` `leaf` `trunk` `crop` `flower` | The land |
| `shallow` `deep` `foam` | The water by the shore, the water far out, and the crests |
| `beam` `wood` `stone` `door` `glass` `metal` `cloth` | Buildings |
| `skin` `crew` `hat` `helmet` `vest` | People. Each member of a crew gets the next `crew` colour, so keep six that are easy to tell apart. |
| `light` `flame` `ember` `smoke` `sun` `sky` `haze` | Light and air. The far end of the town fades into `haze`. |
| `planning` `working` `reviewing` `waiting` `ready` `done` `failed` `clearing` | The states, in town, on the labels and on the board |
| `panel` `ink` `muted` | Labels and board: the background, the words and the quieter words |

- **A list gives every place its own pick.** `roof: ['#ff7a6b', '#ffb84d']` makes some roofs red and some yellow, and a place keeps its colour. `'roof.1'` always means the second one.
- **`night` only needs what you want to change.** `night: { light: '#9fe8ff' }` turns the lamps blue and leaves the rest of the night to Townlet.
- **You can add names.** Circuit has a `trace` and a `chip` of its own, and paints with them.
- **`'#rrggbb'` works wherever a name does.** It gets darker at night by itself, unless it shines.

## Surroundings

| Field | What you can choose |
| --- | --- |
| `shape` | `'hex'`, `'round'` or `'square'` plots. Hex and round ones lie in the same spots, so nobody moves when a town goes from one to the other. |
| `around` | What lies between and around them: `'water'`, `'land'`, `'grid'` or `'space'`. All four use the water colours. On a grid `shallow` paints the lines and `foam` the pulses that run along them. In space `foam` paints the stars. |
| `air` | `'petals'`, `'fireflies'`, `'snow'`, `'rain'`, `'dust'`, `'bubbles'`, `'sparks'` or `'none'`. `{ day: 'petals', night: 'fireflies' }` changes at dusk. |
| `travel` | `'road'` keeps the wagon and the roamers between the plots, `'air'` lets them fly. `{ wagon: 'road', roamer: 'air' }` gives one of each. |
| `light` | `from: [x, y, z]` is where the sun stands. `sun` and `sky` are how strong they are, and 1 is normal. |
| `look.edges` | `{ color, width, strength }` draws a line around every piece |
| `look.fill` | How bright the faces are. Near 0 only the edges are left, like a wireframe. |
| `look.haze` | How much haze lies over the far end, from 0 to 1 |
| `look.clouds` | How dark the shadows of the clouds are. 0 is a clear sky. |
| `look.pixel` | How large one pixel is, for a town made of blocks |

## Where things stand

![One plot with its parts named. The hall, site, works, bunting, flag and ruin share a spot just behind the middle, the tower stands on the right, the signal on the left, and six homes stand along the front.](../.github/guide/plot.jpg)

A point is `[x, y, z]`, with `y` up. A person is about 1 tall and a plot about 10 wide. The town is seen from the corner between `+x` and `+z`, so a building shows its `+z` side on the left and its `+x` side on the right. Nobody sees the other two, and you can leave them blank. In 2D the town is seen from straight above, where a building is only its roof.

Every part is drawn around its own `[0, 0, 0]`, and the town puts it in its place. The top of a plot is at `y = 0`. What lies between the plots is 0.85 lower, so a boat or a cart starts at `y = -0.85`.

## Parts

A part is a function that gets a kit to draw with, and what it should know:

```js
hall(kit, { level, busy }) {
  for (let floor = 0; floor < level; floor++) {
    kit.box('wall', [2.4, 1, 2], [0, floor, 0]);
    kit.window([0.4, 0.5], [0, floor + 0.3, 1], { lit: busy });
  }
  kit.gable('roof', [2.8, 1.1, 2.4], [0, level, 0]);
}
```

| Part | When you see it | What it is told |
| --- | --- | --- |
| `ground` | Every plot, with its top at `y = 0` | `wild`: nobody lives here |
| `bridge` | Leads from a plot to the next one towards the middle. Draw it from `z = 0` to `z = length`, and a little over both ends. | `length`: 1.5 to 1.9 |
| `wild` | Trees, ponds and rocks on empty land, and around the edge of the others | `room`: 0.7 to 1.1 for a bush or a tree, 2.4 for a pond or a hill |
| `landmark` | The middle of town. Keep it within 2.6 of the middle, because the keepsakes stand around it. | `done`: how many places have finished |
| `keepsake` | What a finished place leaves in the middle of town, nine at most. Make it about 1 wide. | `index` |
| `hall` | The place itself. Keep it within 2.3 of its spot and below 7 tall, because the crew walks around it. | `level`, `busy`, `name`, `state` |
| `site` | A place in `planning`, together with a see-through plan of its hall | the same as `hall` |
| `works` | A crane or scaffolding while a place is `working` | the same as `hall` |
| `tower` | Watches over a place in review | the same as `hall` |
| `signal` | A place that is `waiting` for someone. Make this the brightest thing in town. | the same as `hall` |
| `bunting` | A place that is `ready` | the same as `hall` |
| `flag` | A place that is `done` | the same as `hall` |
| `ruin` | A place that `failed`, or that is being cleared | the same as `hall` |
| `home` | One for each of the crew, six at most. The town turns its `+z` side to the front. | `index`, `awake`: whether they are at work |
| `worker` | A person who faces `+z` | `role`: `'crew'`, `'reviewer'` or `'clearer'`. `index`: 0, 1 or 2, for three kinds of crew |
| `wagon` | Brings the clearing crew. It faces `+z`. Keep it below 1.4 wide, so it fits between two plots. | `cargo`: `'nothing'`, `'rubble'` or `'keepsake'` |
| `roamer` | Passes by now and then, facing `+z` | `index` |

`level` runs from 1 to 5 as a place makes progress. `busy` is true while someone is at work there, which is when windows glow and chimneys smoke.

- **Draw from the ground up.** New pieces drop into place in the order you draw them.
- **Let each level add to the one before.** Townlet compares the two drawings. Pieces that stay the same stay where they are, and only the new ones arrive.
- **`'crew'` is a colour that changes.** In a `home` and on a `worker` it is the colour of that person.
- **Keep a `worker` plain.** Everyone is a copy of one drawing, so it cannot have lights, moving groups or see-through pieces.
- **A mistake never empties the town.** A part that throws is drawn the way Cove does it, and the console tells you why.

## The kit

![Every shape and effect of the kit, each with its name.](../.github/guide/kit.jpg)

`kit.box('wall', [2, 1, 3])` draws a box that is 2 wide, 1 high and 3 deep. Shapes stand on `at`, which is `[0, 0, 0]` when you leave it out. A ball and a ring are centred on it.

| Shape | What it draws |
| --- | --- |
| `box(color, [width, height, depth], at, look)` | A box |
| `post(color, [radius, height, top], at, look)` | A round post. `top` is its radius at the top, if that is another one. |
| `cone(color, [radius, height], at, look)` | A cone |
| `ball(color, radius, at, look)` | A ball. `[x, y, z]` instead of one radius makes it an egg. |
| `dome(color, [radius, height], at, look)` | Half a ball |
| `gable(color, [width, height, depth], at, look)` | A roof with two slopes and its ridge along x |
| `hip(color, [width, height, depth], at, look)` | A roof with four slopes. `look.ridge` is how long its ridge is, from 0 (a pyramid) to 1. |
| `wedge(color, [width, height, depth], at, look)` | A ramp that climbs away from `+z` |
| `ring(color, [radius, thickness], at, look)` | A ring that lies flat |
| `bar(color, from, to, thickness, look)` | A straight bar between two points |
| `slab(color, [[x, z], …], height, at, look)` | Any flat outline without dents, given a height |
| `spun(color, [[radius, height], …], at, look)` | An outline spun around, for vases, bells and towers |
| `tile(color, height, y, look)` | A slab in the shape of the plot. `look.grow` makes it wider. |
| `mesh(color, geometry, at, look)` | Any three.js geometry |

`look` is an object, and everything in it is optional:

| Look | What it does |
| --- | --- |
| `turn` `tilt` `lean` | Turns the piece around the upright axis, forwards and sideways, in radians |
| `shade` | 0.8 is darker, 1.2 is lighter |
| `lit` | Lights up when night falls. `true` uses the colour `light`, or name another. |
| `glow` | Shines by day and by night, from 0 to 1. With `blink: 2` it blinks twice a second. |
| `clear` | How see-through it is, from 0 to 1 |
| `round` | Cuts the edges of a box, a slab or a tile |
| `sides` `detail` `smooth` | How finely round shapes are cut |

Some things live. Windows, flags and rays face `+z`, and `turn: Math.PI / 2` points them at `+x`.

| Effect | What it does |
| --- | --- |
| `window([width, height], at, look)` | Lights up at night. `lit: busy` keeps it dark while nobody works. |
| `flag(color, [width, height], at, look)` | Waves from its pole |
| `smoke(color, at, { size, height, count, speed, glow })` | Puffs that rise and fade |
| `fire(at, size)` | Flames, and the light they give |
| `light(color, radius, at, { strength, halo, day, flicker })` | Light on the ground and on everything near. `halo` is the glow around the lamp, and `day` is how much is left by day. |
| `ray(color, [length, width], at, { turn, tilt, strength, day })` | A beam, for a lighthouse or a spotlight |
| `pulse(color, radius, at)` | Rings that spread over the ground and ask to be noticed |
| `shade([width, depth], at, strength)` | A soft dark patch that seats things on the ground |

Groups put several pieces somewhere at once:

```js
// Moves, turns or scales what you draw inside. `sway` lets the wind move it.
kit.group({ at: [1, 0, 2], turn: 0.4, scale: 0.8, sway: 0.02 }, () => {
  kit.post('trunk', [0.1, 1]);
  kit.ball('leaf', 0.6, [0, 1.4, 0]);
});

// Moves on every frame. Draw with the kit that you get inside.
kit.moving({ at: [0, 3, 0] }, (sails) => {
  sails.box('cloth', [0.4, 3, 0.05]);
}, (sails, seconds) => {
  sails.rotation.z = seconds * 0.3;
});

// A see-through plan of whatever you draw inside.
kit.ghost('planning', () => kit.box('wall', [2, 1, 2]));

// Another part of your world, such as a keepsake on the wagon.
kit.part('keepsake');
```

`kit.random(min, max)`, `kit.pick(list)` and `kit.chance(0.3)` give every place its own look. They come out the same each time, so a place never changes its mind.

## Rules

Rules say what a state looks like. A world can change them, and so can `createTown('#town', { rules })`, which has the last word.

```js
rules: {
  waiting: { label: 'Needs feeding' },                             // other words
  hatching: { like: 'working', label: 'Hatching', color: 'ember' }, // a new state
}
```

| Field | What it means |
| --- | --- |
| `like` | The state to start from |
| `label` | The words under the name |
| `color` | A colour of the world |
| `shows` | The parts that stand on the plot: `hall`, `site`, `works`, `tower`, `signal`, `bunting`, `flag`, `ruin`, or `plan` for a see-through hall |
| `crew` | What the crew does: `'gather'`, `'build'`, `'inspect'`, `'wait'`, `'cheer'` or `'rest'` |
| `urgency` | Higher goes first. From 7 on the label is filled with its colour. |
| `level` | How tall the hall is, from 0 to 5, when a place sends no progress |
| `keeps` | Whether the place leaves a keepsake in the middle of town |

## Before you call it done

- **Look at it by day and by night**, with one place, with seven and with forty. `Townlet.simulate(town, { size: 40 })` fills a town with a made-up busy day.
- **Tell the seven states apart from across the room.** If two look alike, change their silhouettes before their colours.
- **Look at it in 2D.** `town.setView('2d')` makes a flat map of your world, and you draw nothing extra for it. What is tall and thin all but disappears from above, so let each state have something wide as well. A `flag` leans back there, so it still shows.
- **Watch the clearing crew once.** Send `{ type: 'gone', id }` and follow the wagon from the edge of town and back.
- **Weigh it.** `town.inspect()` counts what is drawn. With forty places the worlds that come with Townlet take 420 to 550 draw calls and less than a million triangles. Each `moving` group is a few draw calls of its own, so use it for the few things that matter.
- **Take pictures.** `town.advance(3)` lets three seconds pass at once and draws what is there then.

[Cove](../src/worlds/cove.js), [Mesa](../src/worlds/mesa.js) and [Circuit](../src/worlds/circuit.js) are made with nothing but this kit.
