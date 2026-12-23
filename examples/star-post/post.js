const find = (selector) => document.querySelector(selector);
const clone = (selector) => find(selector).content.firstElementChild.cloneNode(true);
const motion = find('#motion');
motion.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('still', !motion.checked);

// Townlet fills the plots in pairs. Flights count spaces around the ring instead.
const plots = ['Moss', 'Frost', 'Sugar', 'Dune', 'Flare', 'Orbit'];
const ring = ['Dune', 'Orbit', 'Frost', 'Sugar', 'Flare', 'Moss'];
const runs = [
  { fuel: 8, stops: {} },
  { fuel: 7, stops: { Frost: 1 } },
  { fuel: 7, stops: { Moss: 1, Orbit: 6 } },
  { fuel: 8, stops: { Sugar: 3, Flare: 5 } },
  { fuel: 8, stops: { Frost: 2, Orbit: 4, Flare: 6 } },
  { fuel: 8, stops: { Dune: 2, Orbit: 5 } },
];
let run = 0;
const route = [];

function distance(from, to) {
  if (!from) return 1;
  const steps = Math.abs(ring.indexOf(from) - ring.indexOf(to));
  return Math.min(steps, ring.length - steps);
}

const town = Townlet.createTown('#town', {
  world: starPost(), board: false, title: 'Star Post', mode: 'day', motion: motion.checked ? 'full' : 'still',
});
town.set(plots.map((id) => ({ id, state: 'waiting' })));
town.advance(0.8);
const pin = townPins(find('.townlet'), plots);
if (find('#postcard')) {
  find('#guide footer').textContent = 'This view uses a still of the Townlet galaxy because WebGL is unavailable. All six runs are playable.';
}

const rocket = find('#rocket');
const home = find('#home');
const path = find('#flight path');
const planets = new Map();
pin(home, '');
home.append(rocket);
for (const name of ring) {
  const button = clone('#stop');
  button.dataset.planet = name;
  button.querySelector('b').textContent = name;
  const port = document.createElement('span');
  port.className = 'port';
  button.append(port);
  pin(button, name);
  planets.set(name, { button, port });
  find('#letters-out').append(clone('#letter'));
}

function burst(port) {
  for (let i = 0; i < 9; i++) {
    const star = document.createElement('span');
    star.className = 'spark';
    star.textContent = '✦';
    star.ariaHidden = 'true';
    port.append(star);
    const angle = `rotate(${i * 40}deg)`;
    star.animate([
      { transform: `${angle} translateY(-1em)`, opacity: 1 },
      { transform: `${angle} translateY(-4.2em) scale(.1)`, opacity: 0 },
    ], { duration: 520, easing: 'ease-out' }).onfinish = () => star.remove();
  }
}

// Dock first, then fly in from the previous port. The ship stays attached if the
// camera moves or the player turns their screen halfway through the flight.
function fly(port, won) {
  const start = rocket.parentElement.getBoundingClientRect();
  for (const animation of [...rocket.getAnimations(), ...path.getAnimations()]) animation.cancel();
  port.append(rocket);
  if (!motion.checked || port === home) return;
  const end = port.getBoundingClientRect();
  const dx = end.x - start.x, dy = end.y - start.y;
  const lift = Math.min(115, Math.hypot(dx, dy) * 0.46, start.y, end.y);
  path.setAttribute('d', `M${start.x} ${start.y} q${dx / 2} ${dy / 2 - lift} ${dx} ${dy}`);
  path.animate({ opacity: [0, 1, 1, 0] }, 580);
  const frames = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    const x = dx * (t - 1), y = (dy + 2 * lift * t) * (t - 1);
    const angle = Math.atan2(dy + 2 * lift * (2 * t - 1), dx);
    return { transform: `translate(${x}px, ${y}px) rotate(${angle}rad) scale(${1 + 0.32 * Math.sin(t * Math.PI)})` };
  });
  rocket.animate(frames, { duration: 440, easing: 'ease-in-out' }).onfinish = () => {
    if (won) for (const planet of planets.values()) burst(planet.port);
    else burst(port);
  };
}

const sound = find('#sound');
let audio;
function chime(...notes) {
  if (sound.ariaPressed === 'false' || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  notes.forEach((hz, i) => {
    const at = audio.currentTime + i * 0.095;
    const wave = audio.createOscillator();
    const volume = audio.createGain();
    wave.frequency.value = hz;
    wave.connect(volume).connect(audio.destination);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.105, at + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.44);
    wave.start(at);
    wave.stop(at + 0.45);
  });
}

let timer;
function warn(text) {
  clearTimeout(timer);
  find('#notice').textContent = text;
  timer = setTimeout(() => { find('#notice').textContent = ''; }, 1900);
  chime(294, 220);
}

const next = find('#next');
const undo = find('#undo');
const again = find('#again');

function showRun() {
  const { fuel, stops } = runs[run];
  const count = route.length;
  const left = fuel - route.reduce((used, name, i) => used + distance(route[i - 1], name), 0);
  const due = ring.find((name) => stops[name] === count + 1);
  const won = count === ring.length;
  const last = run === runs.length - 1;
  let canFly = false;
  find('#notice').textContent = '';
  for (const [name, { button, port }] of planets) {
    const delivered = route.includes(name);
    const cost = distance(route.at(-1), name);
    const booked = stops[name] > count + 1;
    const blocked = due && name !== due ? `Fly to ${due} first!`
      : booked ? `${name} is stop ${stops[name]}.`
      : cost > left ? `You need ${cost} fuel for ${name}.` : '';
    if (!delivered && !blocked) canFly = true;
    button.disabled = delivered;
    button.classList.toggle('delivered', delivered);
    button.classList.toggle('booked', booked);
    button.classList.toggle('due', name === due);
    button.querySelector('.cost span').textContent = booked ? `#${stops[name]}` : cost;
    button.ariaLabel = `${name}, ${delivered ? 'delivered' : booked ? `stop ${stops[name]}` : `${cost} fuel`}`;
    button.onclick = () => {
      if (blocked) return warn(blocked);
      route.push(name);
      town.apply({ type: 'place', id: name, state: 'delivered' });
      const complete = route.length === ring.length;
      fly(port, complete);
      if (complete) chime(523, 659, 784, 1047, 1319, 1568);
      else chime(392, [523, 587, 659, 784, 880][count]);
      showRun();
    };
  }

  find('#run').textContent = `${run + 1}/${runs.length}`;
  find('#count').textContent = `${count}/${ring.length}`;
  find('#fuel').textContent = left;
  for (const [i, letter] of [...find('#letters-out').children].entries()) letter.classList.toggle('sent', i < count);
  const gauge = find('#gauge');
  gauge.classList.toggle('low', left < 3);
  gauge.replaceChildren(...Array.from({ length: fuel }, (_, i) => {
    const cell = document.createElement('i');
    cell.classList.toggle('full', i < left);
    return cell;
  }));

  find('#task').textContent = won ? 'Every planet got its letter!'
    : !canFly ? 'Try a shorter route.'
    : due ? `Stop ${count + 1}: fly to ${due}.`
    : Object.values(stops).some((n) => n > count) ? `Choose stop ${count + 1}. Save numbered planets for later.`
    : count ? 'Short hops save fuel.' : 'Tap a planet to deliver mail.';
  find('#mail').hidden = find('#power').hidden = !canFly;
  find('#result').hidden = canFly;
  find('#result h2').textContent = won ? last ? 'Postmaster!' : 'Mail delivered!' : 'Not enough fuel';
  find('#result p').textContent = won ? last ? 'All 36 letters delivered.' : `6 letters delivered · ${left} fuel to spare`
    : `${count}/6 delivered · ${left} fuel left. Undo a flight.`;
  undo.disabled = again.disabled = !count;
  undo.hidden = again.hidden = won;
  next.hidden = !won;
  next.textContent = last ? 'Play again' : 'Next run';
  if (!canFly) (won ? next : undo).focus({ preventScroll: true });
}

function rewind(count) {
  const removed = route.splice(count);
  town.pause();
  for (const id of removed) town.apply({ type: 'place', id, state: 'waiting' });
  town.resume();
  fly(planets.get(route.at(-1))?.port ?? home);
  showRun();
}

undo.onclick = () => { rewind(route.length - 1); chime(523, 392); };
again.onclick = () => { rewind(0); chime(392); };
next.onclick = () => {
  run = (run + 1) % runs.length;
  rewind(0);
  chime(523, 784);
};
sound.onclick = () => {
  sound.ariaPressed = String(sound.ariaPressed !== 'true');
  chime(659, 880);
};
find('#help').onclick = () => find('#guide').showModal();
motion.onchange = () => {
  document.body.classList.toggle('still', !motion.checked);
  town.setMotion(motion.checked ? 'full' : 'still');
};
showRun();
