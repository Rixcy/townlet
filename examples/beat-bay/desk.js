const find = (selector) => document.querySelector(selector);
const clone = (selector) => find(selector).content.firstElementChild.cloneNode(true);
const motion = find('#motion');
motion.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('still', !motion.checked);

const band = makeBand(showStep);
band.motion = motion.checked;
const parts = Object.keys(band.song.rows).map((name) => band.channels[name]);
const controls = new Map();
const dj = clone('#dj');
const lights = Array.from({ length: 16 }, () => document.createElement('i'));
find('#lights').append(...lights);

function place({ id, name, steps, on }) {
  const notes = steps.filter(Boolean).length;
  const fans = ['Pip', 'Flo', 'Lola', 'Bop', 'Jazz', 'Kit'];
  return { id, name, state: on ? 'live' : 'muted', progress: notes / 16, crew: on ? fans.slice(0, Math.ceil(notes / 2)) : [] };
}

const town = Townlet.createTown('#town', {
  world: beatBay(band), title: 'Beat Bay', board: false, mode: 'day', motion: motion.checked ? 'full' : 'still',
});
town.set(Object.values(band.channels).map(place));
town.advance(0.8);

const anchor = townPins(find('.townlet'), Object.values(band.channels).map(({ id }) => id));
if (find('#postcard')) {
  find('#guide footer').textContent = 'This view uses stills of the Townlet islands because WebGL is unavailable. The whole band is playable.';
}

function refresh(part) {
  const { island, key, pads } = controls.get(part);
  island.ariaPressed = key.ariaPressed = String(part.on);
  pads.forEach((pad, i) => { pad.ariaPressed = String(part.steps[i]); });
  town.apply({ type: 'place', ...place(part) });
}

function toggle(part) {
  band.toggle(part);
  refresh(part);
  if (part.on) floatNote(part);
}

function makeRow(part, index) {
  const island = clone('#island');
  island.dataset.part = part.id;
  island.querySelector('.name').textContent = part.name;
  island.setAttribute('aria-keyshortcuts', String(index + 1));
  island.onclick = () => toggle(part);
  anchor(island, part.id);

  const row = document.createElement('div');
  row.className = 'row';
  row.dataset.part = part.id;
  const key = document.createElement('button');
  key.className = 'part';
  key.textContent = part.name;
  key.onclick = () => toggle(part);
  const pads = part.steps.map((_, i) => {
    const pad = document.createElement('button');
    pad.className = 'pad';
    pad.setAttribute('aria-label', `${part.name}, step ${i + 1}`);
    pad.tabIndex = i ? -1 : 0;
    pad.onclick = () => {
      part.steps[i] = !part.steps[i];
      band.rescore();
      refresh(part);
      if (part.steps[i] && part.on) floatNote(part);
    };
    pad.onkeydown = (event) => {
      const move = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 16, ArrowUp: -16 }[event.key];
      if (!move) return;
      event.preventDefault();
      const target = index * 16 + i + move;
      const next = controls.get(parts[Math.floor(target / 16)])?.pads[target % 16];
      if (!next) return;
      if (!next.offsetWidth) showBank(target % 16 >= 8);
      next.focus();
    };
    return pad;
  });
  row.append(key, ...pads);
  find('#rows').append(row);
  controls.set(part, { island, key, pads });
  refresh(part);
}

function showBank(second) {
  find('#rows').classList.toggle('second', second);
  find('#banks').firstElementChild.ariaPressed = String(!second);
  find('#banks').lastElementChild.ariaPressed = String(second);
  for (const { pads } of controls.values()) {
    pads[0].tabIndex = second ? -1 : 0;
    pads[8].tabIndex = second ? 0 : -1;
  }
}

function floatNote(part) {
  if (!motion.checked) return;
  const { island } = controls.get(part);
  const note = clone('#note');
  const side = part.note % 2 ? 1 : -1;
  note.style.left = side > 0 ? '72%' : '15%';
  note.style.top = '13%';
  island.append(note);
  note.animate([
    { transform: `translateY(50%) rotate(${-side * 15}deg) scale(0.65)`, opacity: 0 },
    { transform: `translate(${side * 53}%, -50%) rotate(${side * 9}deg)`, opacity: 1, offset: 0.25 },
    { transform: `translate(${side * 81}%, -165%) rotate(${side * 26}deg)`, opacity: 0 },
  ], 650).onfinish = () => note.remove();
}

function celebrate() {
  if (!motion.checked) return;
  for (const { island } of controls.values()) {
    for (let i = 0; i < 16; i++) {
      const bit = document.createElement('i');
      bit.className = 'confetti';
      bit.style.background = ['var(--paint)', '#fffaf2', '#ffdf40', '#fe5074'][i % 4];
      island.append(bit);
      const x = (Math.random() - 0.5) * 29;
      const y = 3 + Math.random() * 10;
      bit.animate([
        { transform: 'translate(0, 0)', opacity: 1, easing: 'ease-out' },
        { transform: `translate(${x * 0.7}em, -${y}em) rotate(${x * 21}deg)`, opacity: 1, offset: 0.38, easing: 'ease-in' },
        { transform: `translate(${x}em, 8em) rotate(${x * 47}deg)`, opacity: 0 },
      ], 900 + Math.random() * 840).onfinish = () => bit.remove();
    }
  }
}

let messageTimer;
function say(message) {
  clearTimeout(messageTimer);
  find('#toast').textContent = message;
  messageTimer = setTimeout(() => { find('#toast').textContent = ''; }, 1500);
}

function playhead(step) {
  lights.forEach((led, i) => { led.className = i === step ? 'now' : i < step ? 'past' : ''; });
  for (const pad of document.querySelectorAll('.pad.now')) pad.classList.remove('now');
  for (const { pads } of controls.values()) pads[step]?.classList.add('now');
}

function countdown(text) {
  dj.classList.toggle('charging', Boolean(text));
  dj.querySelector('.name').textContent = text || 'Drop!';
}

function showStep({ tick, hits, left }) {
  playhead(tick % 16);
  if (left > 0 && left <= 16) countdown(String(Math.ceil(left / 4)));
  if (left === 0) {
    countdown();
    parts.forEach(refresh);
    celebrate();
    say('Drop!');
  }
  for (const part of hits) {
    if (!part.on || !motion.checked) continue;
    controls.get(part).island.querySelector('.meter').animate({ transform: ['scaleY(1.55)', 'scaleY(0.6)', 'scaleY(1)'] }, 230);
    if (part.note % 2 || part.id === 'bells') floatNote(part);
  }
}

function playback(start) {
  if (start) {
    band.play().catch(() => {
      playback(false);
      countdown();
      say('Audio unavailable. Try another browser.');
    });
  } else {
    band.pause();
  }
  document.body.classList.toggle('playing', start);
  find('#play').ariaLabel = start ? 'Pause' : 'Play';
  find('#play').title = `${find('#play').ariaLabel} (Space)`;
  find('#hint').textContent = start ? 'Tap the DJ for a drop!' : 'Hit play. Tap islands to mix.';
}

function mode(night) {
  document.body.classList.toggle('night', night);
  find('#night').ariaPressed = String(night);
  town.setMode(night ? 'night' : 'day');
}

function tempo(change) {
  band.bpm = Math.max(68, Math.min(156, band.bpm + change));
  if (change) band.rescore();
  find('#bpm').textContent = band.bpm;
  find('#slower').disabled = band.bpm === 68;
  find('#faster').disabled = band.bpm === 156;
}

function tune(change) {
  band.select(songs.indexOf(band.song) + change);
  if (change) mode(Boolean(band.song.disco));
  else say('Original beat restored');
  find('#song').textContent = band.song.name;
  parts.forEach(refresh);
  tempo(0);
  playhead(-1);
  countdown();
}

parts.forEach(makeRow);
anchor(dj, '');
find('#song').textContent = band.song.name;
tempo(0);
find('#play').onclick = () => playback(!band.playing);
dj.onclick = () => {
  if (!band.playing) playback(true);
  if (dj.classList.contains('charging')) return;
  band.rescore({ drop: true });
  countdown('Ready');
};
find('#prev').onclick = () => tune(-1);
find('#next').onclick = () => tune(1);
find('#slower').onclick = () => tempo(-2);
find('#faster').onclick = () => tempo(2);
find('#remix').onclick = () => {
  band.remix();
  parts.forEach(refresh);
  parts.forEach(floatNote);
  say('Remixed!');
};
find('#studio').onclick = () => {
  const editor = find('#editor');
  editor.hidden = !editor.hidden;
  find('#studio').setAttribute('aria-expanded', String(!editor.hidden));
  if (!editor.hidden && motion.checked) editor.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 200);
};
find('#banks').firstElementChild.onclick = () => showBank(false);
find('#banks').lastElementChild.onclick = () => showBank(true);
find('#reset').onclick = () => tune(0);
find('#night').onclick = () => mode(!document.body.classList.contains('night'));
const guide = find('#guide');
find('#help').onclick = () => guide.showModal();
find('#close').onclick = () => guide.close();
motion.onchange = () => {
  band.motion = motion.checked;
  document.body.classList.toggle('still', !motion.checked);
  town.setMotion(motion.checked ? 'full' : 'still');
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && band.playing) playback(false);
});
document.addEventListener('keydown', (event) => {
  if (guide.open || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.code === 'Space' && event.target === document.body) {
    event.preventDefault();
    find('#play').click();
  }
  if (event.code === 'KeyD') dj.click();
  if (/^[1-6]$/.test(event.key)) toggle(parts[Number(event.key) - 1]);
  if (event.key === 'Escape' && !find('#editor').hidden) {
    event.preventDefault();
    find('#studio').click();
    find('#studio').focus();
  }
});
