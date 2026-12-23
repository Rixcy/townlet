<p align="center">
  <img src=".github/banner.png" width="100%" alt="Townlet. A stream of JSON, as a tiny living town. A harbour town on small islands, in daylight on the left and lit by lanterns on the right.">
</p>

**Townlet turns a stream of JSON into a tiny living town.** Every build, order or server gets a plot of its own. Cranes go up while it is being worked on, a fire burns when it needs you, and a clearing crew comes when it is gone. Put it on your second screen and see from across the room how things are going.

<p align="center">
  <img src=".github/town.gif" width="100%" alt="Messages come in at the top and the town below answers. A new place is planned and then built, another one lights a signal fire, one finishes with confetti, and night falls.">
</p>

## Put a town on your page

```html
<div id="town" style="position: fixed; inset: 0"></div>
<script src="townlet.js"></script>
<script>
  const town = Townlet.createTown('#town');
  town.set([
    { id: 'api', name: 'Checkout API', state: 'working', progress: 0.6, crew: ['Ada', 'Lin', 'Max'] },
    { id: 'login', name: 'Login page', state: 'waiting', note: 'Which plan should this use?', crew: ['Noor'] },
  ]);
</script>
```

That is all of it. To get `townlet.js`, and to watch a made-up busy day first:

```sh
npm install   # also builds dist/townlet.js
npm start     # a busy day at http://localhost:4747
```

If you use a bundler, `import { createTown } from 'townlet'` does the same.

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
  state: 'reviewing',
  progress: 0.9,                       // from 0 to 1, and the building grows along
  note: 'Reading the change',          // one line about what is going on
  crew: ['Ada', { name: 'Kit', role: 'reviewer', note: 'Testing it on a phone' }],
  link: 'https://example.com/482',     // the link and the facts show in the details
  facts: { Branch: 'checkout', Team: 'Web' },
}
```

The state decides what you see:

| `planning` | `working` | `reviewing` | `waiting` |
| :---: | :---: | :---: | :---: |
| ![A see-through plan of a house, with the crew around a table](.github/states/planning.jpg) | ![A house in scaffolding under a yellow crane](.github/states/working.jpg) | ![A lighthouse shines its beam over a finished house](.github/states/reviewing.jpg) | ![A signal fire with orange smoke, and the crew waiting beside it](.github/states/waiting.jpg) |
| The crew bends over a plan | It grows floor by floor | A lighthouse looks it over | A signal fire calls you |

| `ready` | `done` | `failed` | `gone` |
| :---: | :---: | :---: | :---: |
| ![Bunting between poles in front of a house](.github/states/ready.jpg) | ![Confetti over a house with a flag in front](.github/states/done.jpg) | ![Broken walls behind red and white barriers](.github/states/failed.jpg) | ![A work boat at the shore, and three workers taking down what is left](.github/states/gone.jpg) |
| Bunting goes up | Confetti, then a flag | Only walls are left | The clearing crew comes |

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

Or have your coding agent hook it up:

```text
Put a Townlet town on a page and feed it our <deploys>. Read Townlet's README first.
Every <deploy> is a place with an id that never changes. Map its status to one of
Townlet's states, and list whoever or whatever works on it as its crew. Send changes as
they happen over Server-Sent Events, the way examples/serve.js does, and send "gone" when
one is over. Add two or three numbers for the board that people would like to watch.
```

## Make a world

Five colours are enough:

```js
const candy = defineWorld({
  id: 'candy',
  day: { ground: '#ffd1e3', water: '#8fd8ff', wall: '#fff6ec', roof: '#ff6fa3', accent: '#7ccfff' },
});

createTown('#town', { world: candy });
```

![The same town in candy colours: pink land, pink roofs and pale blue water](.github/five-colours.jpg)

Townlet makes every other colour from those, and the night as well. From there you can draw your own buildings, people, trees and boats, one at a time. Whatever you leave out keeps looking like this.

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

Three worlds come with Townlet:

| Cove | Mesa | Circuit |
| :---: | :---: | :---: |
| ![Timbered houses, a windmill and wooden bridges on green islands](.github/worlds/cove-day.jpg) | ![Adobe houses, domes and palms on tables of red rock](.github/worlds/mesa-day.jpg) | ![Towers of servers and chips on white tiles, joined by ribbon cables](.github/worlds/circuit-day.jpg) |
| ![Cove at night, with lit windows and lanterns](.github/worlds/cove-night.jpg) | ![Mesa at night, with warm light on purple rock](.github/worlds/mesa-night.jpg) | ![Circuit at night, in neon blue and orange](.github/worlds/circuit-night.jpg) |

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
  remember: 'my-town',        // a reload puts every place back on its own plot
  onSelect: (place) => {},    // someone picked a place, or null when they let go
});

town.setWorld(circuit);       // the same places, in another world
town.setMode('night');
town.setView('2d');           // and '3d' lets it stand up again
town.focus('login');          // goes there and opens its details
town.pause();                 // and town.resume()
town.destroy();
```

- **It comes in 2D as well.** Every world, yours too, turns into a flat map of itself with nothing extra to draw. Places keep their spots when you swap.
- **It stays calm.** Changes play one at a time and the most urgent goes first. What you missed while you were away has simply happened.
- **It says everything in words too.** The details list every place and everyone at work. They work with the keyboard, with screen readers, and in a browser that cannot draw the town.
- **It can run all day.** It stops drawing when nobody can see it, and gives back what it no longer needs.

| Example | |
| --- | --- |
| [`script-tag.html`](examples/script-tag.html) | The smallest page |
| [`busy-day.html`](examples/busy-day.html) | A made-up busy day, in all three worlds, in 3D and in 2D |
| [`my-world.html`](examples/my-world.html) | A world of your own to start from |
| [`live.js`](examples/live.js) | A server that sends events. This is what `npm start` runs. |
| [`ci.js`](examples/ci.js) | The CI of any GitHub repository: `node examples/ci.js nodejs/node` |

Every example is tested in Chromium, Firefox and WebKit. Townlet is made with [three.js](https://threejs.org). [MIT licence](LICENSE).
