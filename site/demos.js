/** Each example runs on its own page. The same address works here and in the HTML you take away. */
import { $, coloured, copy } from './code.js';

const library = new URL('dist/townlet.js', document.baseURI).href;
const diagram = new URL('examples/diagram.js', document.baseURI).href;

/** @param {string} src */
function files(src) {
  return `<div id="map" style="height: 70vh"></div>
<label><input type="checkbox" id="flat"> View from above</label>
<script src="${library}"></script>
<script src="${diagram}"></script>
<script src="${src}dist/plots.js"></script>
<script src="${src}blocks.js"></script>
<script>
  const images = { color: '#4165ff', order: 0 };
  const code = { color: '#ff783c', order: 1 };
  const sizes = [8120, 5600, 3200, 2048, 910, 600, 420, 286];
  const towers = Plots.arrange(sizes.map((size, i) => ({
    size, group: i < 3 ? images : code
  })));
  const map = document.querySelector('#map');
  const town = townDiagram(map, fileBlocks(towers));
  if (town) {
    town.set(towers.map((_, i) => ({ id: String(i), state: 'file' })));
    const flat = document.querySelector('#flat');
    flat.onchange = () => town.setView(flat.checked ? '2d' : '3d');
  } else map.textContent = 'This starter needs WebGL 2.';
</script>`;
}

/** @param {string} src */
function audio(src) {
  return `<div id="meters" style="aspect-ratio: 2"></div>
<input id="time" type="range" aria-label="Time" value="0" step="0.01" disabled>
<script src="${library}"></script>
<script src="${diagram}"></script>
<script src="${src}dist/track.js"></script>
<script src="${src}spectrum.js"></script>
<script src="${src}meters.js"></script>
<script>
  const meters = document.querySelector('#meters');
  const levels = new Float32Array(96);
  const town = townDiagram(meters, meterBank(levels), '2d');
  if (!town) meters.textContent = 'This starter needs WebGL 2.';
  else Overtone.decode().then(buffer => {
    const spectrum = analyse(buffer);
    const time = document.querySelector('#time');
    time.max = buffer.duration;
    time.disabled = false;
    time.oninput = () => {
      const { bands, hz } = spectrum(time.valueAsNumber);
      meterLevels(bands, levels);
      town.apply({ type: 'stat', id: 'peak', value: hz });
    };
    time.oninput();
  });
</script>`;
}

/** @param {string} src */
function band(src) {
  return `<div id="town" style="height: 70vh"></div>
<button id="music">Play</button>
<script src="${library}"></script>
<script src="${src}music.js"></script>
<script src="${src}bay.js"></script>
<script>
  const band = makeBand(() => {});
  const town = Townlet.createTown('#town', {
    world: beatBay(band), title: 'Beat Bay', board: false,
    rules: { live: { keeps: true }, done: { label: 'Instruments' } }
  });
  town.set(Object.values(band.channels).map(({ id, name }) => ({
    id, name, state: 'live'
  })));

  const music = document.querySelector('#music');
  music.onclick = () => {
    if (band.playing) band.pause();
    else band.play();
    music.textContent = band.playing ? 'Pause' : 'Play';
  };
</script>`;
}

/** @param {string} src */
function mail(src) {
  return `<div id="town" style="height: 70vh"></div>
<button id="send">Deliver a letter</button>
<script src="${library}"></script>
<script src="${src}planets.js"></script>
<script>
  const town = Townlet.createTown('#town', {
    world: starPost(), title: 'Star Post', board: false,
    rules: { delivered: { keeps: true }, done: { label: 'Delivered' } }
  });
  const planets = ['Moss', 'Frost', 'Sugar', 'Dune', 'Flare', 'Orbit'];
  town.set(planets.map(id => ({ id, state: 'waiting' })));

  const send = document.querySelector('#send');
  send.onclick = () => {
    const id = planets.shift();
    town.apply({ type: 'place', id, state: 'delivered' });
    send.disabled = !planets.length;
  };
</script>`;
}

/** @param {string} src */
function type(src) {
  return `<div id="town" style="height: 70vh"></div>
<input id="message" placeholder="Type a message" maxlength="64">
<script src="${library}"></script>
<script src="${src}dist/encoder.js"></script>
<script src="${src}pond.js"></script>
<script>
  const town = Townlet.createTown('#town', {
    world: tokenPond(), title: 'Token Keys', board: false
  });
  const message = document.querySelector('#message');
  message.oninput = () => {
    const tokens = Tokenizer.tokenize(message.value);
    town.pause();
    town.set(tokens.map(({ label }, i) => ({
      ...keyAt(i), name: label
    })));
    town.resume();
  };
  message.oninput();
</script>`;
}

const starters = {
  Footprint: {
    code: files, world: 'blocks.js', hint: 'Give the map eight file sizes, largest first. Switch between the skyline and a view from above.',
  },
  Overtone: {
    code: audio, world: 'meters.js', hint: 'Drag a slider through the sample track. Each of the 96 meters follows one band of frequencies.',
  },
  'Beat Bay': {
    code: band, world: 'bay.js', hint: 'Start with six places and a play button. Each instrument moves to the beat of its own part.',
  },
  'Star Post': {
    code: mail, world: 'planets.js', hint: 'Start with six places and a button. Each click delivers a letter and raises a flag.',
  },
  'Token Keys': {
    code: type, world: 'pond.js', hint: 'Start with an empty pond. Each token in the message gets a place of its own.',
  },
};

/** @param {string} title @param {string} src */
function showCode(title, src) {
  const dialog = /** @type {HTMLDialogElement} */ ($('#snippet'));
  const sheet = $('pre', dialog);
  const status = $('[role=status]', dialog);
  const choices = $('[role=group]', dialog).querySelectorAll('button');
  const starter = starters[title];
  $('h2', dialog).textContent = title;
  $('a', dialog).setAttribute('href', src + starter.world);

  /** @param {string} kind */
  function choose(kind) {
    for (const button of choices) button.ariaPressed = String(button.value === kind);
    const embed = kind === 'embed';
    const html = embed ? `<iframe
  title="${title}"
  src="${src}"
  style="width: 100%; height: clamp(600px, 85vh, 800px); border: 0"
  loading="lazy">
</iframe>` : starter.code(src);
    $('.hint', dialog).textContent = embed ? `Paste this into your page to include the full version of ${title}.` : starter.hint;
    $('code', sheet).replaceChildren(coloured(html));
    sheet.scrollTop = 0;
    status.textContent = '';
    $('.press', dialog).onclick = async () => {
      if (await copy(html)) status.textContent = 'Copied!';
      else {
        window.getSelection()?.selectAllChildren(sheet);
        status.textContent = 'Select Copy on your device.';
      }
    };
  }

  for (const button of choices) button.onclick = () => choose(button.value);
  choose('embed');
  dialog.showModal();
}

export function demos() {
  const player = /** @type {HTMLDialogElement} */ ($('#player'));
  for (const poster of document.querySelectorAll('.posters article')) {
    const title = $('h3', poster).textContent;
    const link = /** @type {HTMLAnchorElement} */ ($('.launch', poster));
    const code = () => showCode(title, link.href);
    $('.code', poster).onclick = code;
    link.onclick = (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      $('h2', player).textContent = title;
      $('.code', player).onclick = code;
      player.showModal();
      // Only the open demo needs a renderer. Closing it stops its audio as well.
      const frame = Object.assign(document.createElement('iframe'), { title, src: link.href });
      frame.onload = () => {
        const page = frame.contentDocument;
        // Escape inside a frame never reaches the outer dialog. Let the demo use it first.
        page?.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && !event.defaultPrevented && !page.querySelector('dialog[open]')) player.close();
        });
      };
      player.append(frame);
      player.onclose = () => frame.remove();
    };
  }
  return player;
}
