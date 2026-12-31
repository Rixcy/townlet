<p align="center">
  <a href="https://townlet.rickbooth.me">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset=".github/hero/still.webp">
      <source media="(max-width: 600px)" type="image/avif" srcset=".github/hero/phone.avif">
      <source type="image/avif" srcset=".github/hero/night.avif">
      <img src=".github/hero/still.webp" width="100%" alt="Townlet: See what needs you from across the room. A signal fire lights up the harbour at night. Upgrade Postgres needs you.">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://townlet.rickbooth.me"><img src=".github/buttons/live.svg" height="51" alt="See it live"></a>&nbsp;
  <a href="https://townlet.rickbooth.me/#make"><img src=".github/buttons/make.svg" height="51" alt="Make one for your tool"></a>&nbsp;
  <a href="docs/worlds.md"><img src=".github/buttons/world.svg" height="51" alt="Draw your own world"></a>
</p>

**Townlet turns a stream of JSON into a tiny living town.** Every build, order or server gets a plot of its own. Cranes go up while it is being worked on, a fire burns when it needs you, and a clearing crew comes when it is gone. Put it on your second screen and see from across the room how things are going.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset=".github/film/still.webp">
    <source media="(max-width: 600px)" type="image/avif" srcset=".github/film/phone.avif">
    <source media="(prefers-color-scheme: dark)" type="image/avif" srcset=".github/film/night.avif">
    <source type="image/avif" srcset=".github/film/day.avif">
    <img src=".github/film/still.webp" width="100%" alt="Someone types JSON and the town below it answers. Search is planned and then built, a signal fire starts at the login page because it needs an answer, and the new docs finish with confetti.">
  </picture>
</p>

## Put a town on your page

Clone it and install. That builds `dist/townlet.js`, one file with everything in it.

```sh
git clone https://github.com/rixcy/townlet
cd townlet
npm install
npm start     # a made-up busy day at http://localhost:4747
```

Put `townlet.js` next to your page, and give the town an element to live in:

```html
<div id="town" style="position: fixed; inset: 0"></div>
<script src="townlet.js"></script>
<script>
  const town = Townlet.createTown('#town');
  town.set([
    { id: 'api', name: 'Checkout API', state: 'working', progress: 0.6,
      crew: ['Ada', 'Lin', 'Max'] },
    { id: 'login', name: 'Login page', state: 'waiting', crew: ['Noor'],
      note: 'Which plan should this use?' },
  ]);
</script>
```

That is all of it. If you use a bundler, `npm install github:rixcy/townlet` and `import { createTown } from 'townlet'` do the same.

## Try it without a feed

Use this instead of `town.set(...)` to start a day at a software team. The town fills straight away, then work arrives, changes hands and ships. No server or fixtures needed.

```js
const stop = town.simulate();
```

Try `town.simulate('quiet')` for about 4 places at half speed, or `town.simulate('busy')` for about 24 at triple speed. The default, `'normal'`, aims for 12. Each call starts a fresh day. [Open the example](examples/busy-day.html) after building to switch presets, change the settings and save JSON.

```js
town.simulate({
  preset: 'busy',
  names: ['Checkout', 'Login', 'Search', 'Reports'],
  crew: ['Kit', 'Noor'],  // [] for no crew
  size: 3,                // leave out to fit the names, up to the preset's size
  speed: 2,               // twice normal speed, whatever the preset
  seed: 'friday',         // repeat the same sequence of changes
});
```

Use **Pause**, **Step** and **Resume** on the board, or call `town.pause()`, `town.stepSimulation()` and `town.resume()`. Step pauses on the next complete update. `stop()` ends just the run that returned it and leaves the town in view. `town.startOver()` clears it too. Connecting a live feed clears the sample first. If a feed is already running, call the stop function from `town.connect()` before simulating.

For a test fixture, `town.snapshot()` gives you a copy of the current places, stats with history and recent news as one ordinary `town` message. It works with real feeds too. It leaves out the camera, the clock and places that already left.

```js
const json = JSON.stringify(town.snapshot());
town.startOver();
town.apply(json);
```

`Townlet.simulate(town, options)` works too. For a server or a test that controls its own clock, `Townlet.busyDay(options)` yields `{ wait, message }` pairs. Wait that many seconds before sending each message.

## Have your agent build it

Copy this, change what is in brackets and give it to your coding agent:

```text
Build a living town for <our tool> with Townlet: https://github.com/rixcy/townlet.
Read its README first.

Put the town on a page of its own and feed it our <deploys>. Every <deploy> is a place with
an id that never changes. Map its status to one of Townlet's states, and list whoever or
whatever works on it as its crew. Send changes as they happen over Server-Sent Events, the
way examples/serve.js does, and send "gone" when one is over. Add two or three numbers for
the board that people would like to watch.
```

Or make yours at [townlet.rickbooth.me](https://townlet.rickbooth.me/#make) first. Say what you track, pick a world and mix your own colours while a preview runs beside it. The prompt you copy there says what you made.

<p align="center">
  <a href="https://townlet.rickbooth.me/#make">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/maker/night.webp">
      <img src=".github/maker/day.webp" width="100%" alt="The page where you make your own. On the left you write the name of your tool and what it tracks, pick a world and mix five colours. On the right a town with sample data shows what you picked.">
    </picture>
  </a>
</p>

## Send it JSON

From then on, send what changes:

```js
town.apply({ type: 'place', id: 'login', state: 'working', note: 'On it' });
```

Or give the town an address to listen to. It reads Server-Sent Events, lines of JSON, a WebSocket, or a plain JSON file that it asks for every five seconds, and it reconnects by itself.

```js
town.connect('/events');
```

There are five messages:

```jsonc
// A place appears or changes. Send only what is new.
{ "type": "place", "id": "api", "progress": 0.8 }

// A place goes away. One that was done leaves a small house in the middle of town.
{ "type": "gone", "id": "api", "state": "done" }

// A number on the board under the town. Its history becomes a line, and a value
// like { "Web": 4, "Data": 2 } becomes bars.
{ "type": "stat", "id": "cost", "label": "Cost", "value": 41.5, "format": "USD" }

// A line on the ticker.
{ "type": "news", "text": "Version 4.2 is out" }

// Everything at once. Places that are not in it are gone.
{ "type": "town", "places": [], "stats": [], "news": [] }
```

And this is a place. Only the `id` is required:

```js
{
  id: 'api',
  name: 'Checkout API',
  state: 'reviewing',                  // or planning, working, waiting, ready, done or failed
  progress: 0.9,                       // from 0 to 1, and the building grows along
  note: 'Reading the change',          // one line about what is going on
  crew: ['Ada', { name: 'Kit', role: 'reviewer', note: 'Testing it on a phone' }],
  link: 'https://example.com/482',     // the link and the facts show in the details
  facts: { Branch: 'checkout', Team: 'Web' },
}
```

The state decides what you see:

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset=".github/states/still.webp">
    <source media="(max-width: 600px)" type="image/avif" srcset=".github/states/phone.avif">
    <source media="(prefers-color-scheme: dark)" type="image/avif" srcset=".github/states/night.avif">
    <source type="image/avif" srcset=".github/states/day.avif">
    <img src=".github/states/still.webp" width="100%" alt="The same house in every state. planning: the crew bends over a plan. working: it grows floor by floor, with a crane. reviewing: a lighthouse looks it over. waiting: a signal fire calls you. ready: bunting goes up. done: confetti by day or fireworks at night, then a flag. failed: only walls are left. gone: the clearing crew comes.">
  </picture>
</p>

Your states have other names? Say what they are like:

```js
createTown('#town', {
  rules: {
    healthy: { like: 'ready', label: 'Up' },
    deploying: { like: 'working' },
    down: { like: 'waiting', label: 'Down' },
  },
});
```

## Hear when a place needs you

Townlet is silent by default. Give `sounds` the URL of a short audio file for each state you want to hear. If you only want a bell when someone needs an answer, keep just `waiting`.

```js
const town = createTown('#town', {
  sounds: {
    waiting: '/sounds/bell.mp3',
    done: '/sounds/chime.wav',
    failed: '/sounds/buzz.mp3',
  },
});
town.connect('/events');
```

**Click, tap or press a key on the page once** so the browser can play audio. Townlet skips earlier alerts, the first snapshot and the first second of catch-up after a start or reconnect. Serve the files from your site or a host that allows cross-origin requests.

A sound plays when a place enters that state, even if the town is off screen or the picture is paused. Progress updates won't ring the bell again. If several places change in one update, you hear just the most urgent configured state (`waiting` before `failed` or `done`). For a custom state like `down`, use its own name in `sounds`.

## Make a world

Five colours are enough:

```js
const candy = defineWorld({
  id: 'candy',
  day: {
    ground: '#ffd1e3', water: '#8fd8ff', wall: '#fff6ec',
    roof: '#ff6fa3', accent: '#7ccfff',
  },
});

createTown('#town', { world: candy });
```

Townlet makes every other colour from those, and the night as well. These seven are a few colours and a word or two each. Try them at [townlet.rickbooth.me](https://townlet.rickbooth.me/#make).

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset=".github/worlds/phone.webp">
    <source media="(prefers-color-scheme: dark)" srcset=".github/worlds/night.webp">
    <img src=".github/worlds/day.webp" width="100%" alt="The word TOWNLET cut into seven slices, each in another world with the five colours it is made of: Candy, Winter, Sakura, Moon, Ember, Neon and Pixel.">
  </picture>
</p>

From there you can draw your own buildings, people, trees and boats, one at a time. Whatever you leave out keeps looking the way it does here.

```js
parts: {
  landmark(kit) {
    kit.post('wall', [0.16, 3.4]);
    kit.ball('roof', 1.3, [0, 4.4, 0]);
  },
},
```

[The world guide](docs/worlds.md) has every part, shape and colour. It is also all your coding agent needs:

```text
Make a Townlet world of <a coral reef>. Read docs/worlds.md first, and work in
examples/my-world.html, which shows one place in every state. Start with five colours and
look at the page. Then draw the parts one at a time: ground, hall, landmark, home, worker,
signal, tower, works, wagon and roamer. Look at the page after each one, by day and with
?mode=night, and fix what looks off before you go on. You are done when all seven states
can be told apart from across the room.
```

Three worlds come with Townlet, drawn by hand:

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset=".github/towns/phone.webp">
    <source media="(prefers-color-scheme: dark)" srcset=".github/towns/night.webp">
    <img src=".github/towns/day.webp" width="100%" alt="Three small towns. Cove has timbered houses and a windmill on green islands. Mesa has adobe houses and palms on red rock. Circuit has towers of chips on white tiles.">
  </picture>
</p>

## Look at it from above

Every world, yours too, turns into a flat map of itself with nothing extra to draw. Places keep their spots when you swap with `town.setView('2d')`.

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset=".github/views/phone.webp">
    <source media="(prefers-color-scheme: dark)" srcset=".github/views/night.webp">
    <img src=".github/views/day.webp" width="100%" alt="The same town twice. On the left it stands up in 3D, on the right it is a flat map seen from straight above.">
  </picture>
</p>

## Everything else

```js
import { circuit, createTown, mesa } from 'townlet';

const town = createTown('#town', {
  world: mesa,
  mode: 'auto',               // 'day', 'night', 'auto' follows the system, 'clock' follows the time
  view: '3d',                 // '2d' shows it as a flat map, seen from straight above
  title: 'Old Town',          // the name in the middle of town
  board: true,                // false leaves out the numbers
  motion: 'auto',             // 'full', 'still', or 'auto' to follow the system's reduced motion
  fps: 30,
  sounds: { waiting: '/sounds/bell.mp3' }, // leave out for a silent town
  remember: 'my-town',        // a reload puts every place back on its own plot
  onSelect: (place) => {},    // someone picked a place, or null when they let go
});

town.setWorld(circuit);       // the same places, in another world
town.setMode('night');
town.setView('2d');           // and '3d' lets it stand up again
town.setTitle('New Town');
town.startOver({ title, rules }); // empties it for something else to show, much quicker than a new town
town.focus('login');          // goes there and opens its details
town.pause();                 // and town.resume()
town.destroy();
```

- **It stays calm.** Changes play one at a time and the most urgent goes first. What you missed while you were away has simply happened.
- **It says everything in words too.** The details list every place and everyone at work. They work with the keyboard, with screen readers, and in a browser that cannot draw the town.
- **It can run all day.** It stops drawing when nobody can see it, and gives back what it no longer needs.

| Example | |
| --- | --- |
| [`script-tag.html`](examples/script-tag.html) | The smallest page |
| [`busy-day.html`](examples/busy-day.html) | Simulate a quiet or busy day, step through it and save the data as JSON |
| [`my-world.html`](examples/my-world.html) | A world of your own to start from |
| [Footprint](examples/footprint/) | Explore a local folder by file size. The map shows the 144 largest files. The list includes them all. |
| [Overtone](examples/overtone/) | Play “Split Light”, a loop generated for Overtone with ElevenLabs, or open an audio file up to 50 MB. Drag across the spectrum to hear a frequency band. |
| [Beat Bay](examples/beat-bay/) | Mix a track on six musical islands. Each instrument is a place. |
| [Star Post](examples/star-post/) | Plan a mail route around six planets. A delivery changes a place's state. |
| [Token Keys](examples/token-keys/) | Type a message and watch each GPT-4o token get its own island. Tokenization runs in the browser. |
| [`live.js`](examples/live.js) | A server that sends events. This is what `npm start` runs. |
| [`ci.js`](examples/ci.js) | The CI of any GitHub repository: `node examples/ci.js nodejs/node`. Public ones also work [in the browser](https://townlet.rickbooth.me). |

## Work on it

```sh
npm run check               # the types
npm test                    # everything that does not need a browser
npx playwright install      # once, for the next one
npm run test:browser        # every example in Chromium, Firefox and WebKit
npm run site -- --serve     # the landing page, at http://localhost:4748
```

Townlet is made with [three.js](https://threejs.org). [MIT licence](LICENSE).
