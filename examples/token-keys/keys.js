const find = (selector) => document.querySelector(selector);
const message = find('#message');
const motion = find('#motion');
motion.checked = !matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('still', !motion.checked);

// The on-screen keyboard can cover part of 100dvh. Keep both the pond and the chat above it.
visualViewport.addEventListener('resize', () => {
  find('main').style.maxHeight = visualViewport.scale === 1 ? `${visualViewport.height}px` : '';
});

let typingUntil = 0;
const town = Townlet.createTown('#town', {
  world: tokenPond(() => performance.now() < typingUntil), title: 'Token Keys', board: false,
  mode: 'day', motion: motion.checked ? 'full' : 'still',
});
town.set([]);
town.advance(0.8);

const plots = Array.from({ length: 18 }, (_, i) => keyAt(i));
const pin = townPins(find('.townlet'), plots.map(({ id }) => id));
const hello = find('#hello');
pin(hello, '');

const postcard = find('#postcard');
const narrow = matchMedia('(max-width: 600px), (max-height: 480px)');
const pageSize = () => narrow.matches || postcard ? 6 : plots.length;
const nearest = { block: 'nearest', inline: 'nearest' };
const keys = [];
let tokens = [];
let first = 0;

function highlight(index) {
  keys.forEach(({ island, piece }, i) => {
    island.ariaPressed = piece.ariaPressed = String(i === index);
  });
}

function select(index) {
  const { start, end } = tokens[first + index];
  highlight(index);
  keys[index].piece.scrollIntoView(nearest);
  message.focus({ preventScroll: true });
  message.setSelectionRange(start, end);
}

function addKey({ id, state }, index) {
  const island = find('#island').content.firstElementChild.cloneNode(true);
  const piece = document.createElement('button');
  piece.className = 'piece raised';
  const pair = [island, piece];
  const light = (reason, on) => {
    for (const button of pair) button.classList.toggle(reason, on);
  };
  for (const button of pair) {
    button.style.setProperty('--paint', keycaps[state]);
    button.onclick = () => select(index);
    button.onpointerenter = ({ pointerType }) => {
      if (pointerType === 'touch') return;
      light('over', true);
      if (button === island && !find('.piece:focus-visible')) piece.scrollIntoView(nearest);
    };
    button.onpointerleave = () => light('over', false);
    button.onfocus = () => {
      light('focused', true);
      piece.scrollIntoView(nearest);
    };
    button.onblur = () => light('focused', false);
  }
  pin(island, id);
  find('#pieces').append(piece);
  keys.push({ island, piece });
}

// Skip the building and clearing scenes so each key has somewhere to land.
function arrange(count) {
  town.pause();
  town.set(plots.slice(0, count));
  town.resume();
  town.advance(0);
}

// When the chat gains a row, refit the labels to the new canvas before the next paint.
new ResizeObserver(() => arrange(keys.length)).observe(find('#town'));

// One or two rings at a time keep even the outermost keys readable. Edits can
// merge or split earlier tokens, so follow the caret rather than the last island.
function show(index) {
  const size = pageSize();
  first = Math.floor(index / size) * size;
  const page = tokens.slice(first, first + size);
  if (page.length !== keys.length) arrange(page.length);

  while (keys.length > page.length) {
    const { island, piece } = keys.pop();
    (postcard ? island.parentElement : island).remove();
    piece.remove();
  }
  page.forEach(({ id, label }, i) => {
    if (!keys[i]) addKey(plots[i], i);
    const { island, piece } = keys[i];
    const number = first + i + 1;
    island.ariaLabel = piece.ariaLabel = `Token ${number}: ${label}, ID ${id}`;
    island.querySelector('.number').textContent = number;
    island.querySelector('.identity').textContent = `ID ${id}`;
    island.querySelector('bdi').textContent = piece.textContent = label;
    island.style.setProperty('--letters', label.length);
  });
  highlight(-1);
  find('#count').textContent = `${tokens.length} ${tokens.length === 1 ? 'token' : 'tokens'}`;
  hello.hidden = find('#sample').hidden = tokens.length > 0;
  find('#clear').hidden = find('#split').hidden = !tokens.length;
  find('#pages').hidden = tokens.length <= size;
  find('#prev').disabled = first === 0;
  find('#next').disabled = first + size >= tokens.length;
  find('#range').textContent = page.length === 1 ? `${first + 1}` : `${first + 1}–${first + page.length}`;
  keys[index - first]?.piece.scrollIntoView(nearest);
}

// Fly relative to the destination so that a key follows its island even if the
// next keystroke changes the camera framing before this one lands.
function fly({ island, piece }, text, delay) {
  const key = document.createElement('kbd');
  key.className = 'raised';
  key.ariaHidden = 'true';
  key.textContent = text;
  island.append(key);
  const start = piece.getBoundingClientRect();
  const end = island.getBoundingClientRect();
  const dx = start.x + start.width / 2 - end.x - end.width / 2;
  const dy = start.y + start.height / 2 - end.y - end.height / 2;
  const turn = dx < 0 ? 1 : -1;
  const frames = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, arc = 4 * t * (1 - t);
    const x = dx * (1 - t) + turn * 42 * arc;
    const y = dy * (1 - t) - 56 * arc;
    return { transform: `translate(${x}px, ${y}px) rotate(${turn * 18 * arc}deg) scale(${0.72 + arc * 0.5})` };
  });
  key.animate(frames, { duration: 520, delay, fill: 'backwards', easing: 'ease-in-out' }).onfinish = () => {
    key.remove();
    island.querySelector('bdi').animate({ transform: ['scale(.72)', 'scale(1.2)', 'scale(1)'] }, 230);
  };
}

function read(input) {
  tokens = Tokenizer.tokenize(message.value);
  const caret = message.selectionStart;
  show(Math.max(0, tokens.findLastIndex((token) => token.start < caret)));
  if (!motion.checked || !input) return;
  typingUntil = performance.now() + 520;
  let delay = 0;
  keys.forEach((key, i) => {
    const { start, end, label } = tokens[first + i];
    if (start >= caret || end <= caret - input.length) return;
    fly(key, input.length === 1 && !/\s/.test(input) ? input : label, delay);
    delay += 55;
  });
}

let before;
message.onbeforeinput = () => { before = message.selectionStart; };
message.oninput = (event) => read(event.data ?? message.value.slice(before, message.selectionStart));
message.onpointerdown = () => highlight(-1);
message.onkeydown = (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'Escape'].includes(event.key)) highlight(-1);
};
find('#sample').onclick = () => {
  message.value = 'Small frog, big dreams!';
  message.focus();
  read(message.value);
};
find('#clear').onclick = () => {
  message.value = '';
  message.focus();
  read();
};
find('#prev').onclick = () => show(first - pageSize());
find('#next').onclick = () => show(first + pageSize());
narrow.onchange = () => show(first);
find('#help').onclick = () => find('#guide').showModal();
find('#help').disabled = false;
motion.onchange = () => {
  document.body.classList.toggle('still', !motion.checked);
  town.setMotion(motion.checked ? 'full' : 'still');
};
// Someone may already have typed while the vocabulary was loading.
read(message.value);
if (!matchMedia('(pointer: coarse)').matches) message.focus({ preventScroll: true });
