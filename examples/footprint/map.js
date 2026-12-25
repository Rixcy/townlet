// The rounded square in blocks.js, seen along its diagonal in a 200 × 200 box.
const back = 'M-93 0q0 -7 7 -14l72 -72q14 -14 28 0l72 72q7 7 7 14';
const front = 'q0 7 -7 14l-72 72q-14 14 -28 0l-72 -72q-7 -7 -7 -14';
const hull = h => `${back}v${h}${front}Z`;

function column(height, unit) {
  const side = hull(height * unit);
  const roof = `<path class="roof" d="${hull(0)}"/>`;
  const rim = `<path class="rim" d="${side}"/>`;
  if (!unit) return roof + rim;
  // Count from the floor so neighbouring columns have the same spacing, even at different heights.
  const step = blockWidth * .75;
  let seams = '';
  for (let y = step; y < height - 2 * capHeight; y += step) seams += `M93 ${(height - y) * unit}${front}`;
  return `
    <path d="${side}"/>
    <path class="facet" d="${side}"/>
    <path class="shade" d="${side}"/>
    <path class="seams" d="${seams}"/>
    <path class="cap" d="${hull(capHeight * unit)}"/>
    ${roof}${rim}`;
}

function fileMap(preview, pick) {
  const frame = document.querySelector('#frame');
  const canvas = document.querySelector('#town');
  const svg = document.querySelector('#blocks');
  const tag = document.querySelector('#tag');
  const towers = [];
  const town = accelerated() ? townDiagram(canvas, fileBlocks(towers)) : null;
  svg.classList.toggle('native', !!town);
  let bounds, active, drag;
  let flat = false, zoom = 1, dx = 0, dy = 0;

  function draw() {
    const { half: w, depth: d } = Plots.project(towers, flat, blockWidth, scale);
    const sorted = [...towers].sort((a, b) => a.y - b.y);
    const left = Math.min(...sorted.map(t => t.x)) - w, right = Math.max(...sorted.map(t => t.x)) + w;
    const top = Math.min(...sorted.map(t => t.y - t.rise)) - d, bottom = sorted.at(-1).y + d;
    bounds = { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
    svg.classList.toggle('flat', flat);
    const shadow = sorted.map(({ x, y, rise }) => `M${x - w},${y}l${w},${-d} ${w + rise * .44},${d + rise * .14} ${-w},${d}Z`).join('');
    svg.innerHTML = `<path class="shadow" d="${shadow}"/>`;
    for (const tower of sorted) {
      const { x, y, rise, height, file, color, amount } = tower;
      const g = document.createElementNS(svg.namespaceURI, 'g');
      g.setAttribute('class', 'block');
      g.setAttribute('transform', `translate(${x},${y - rise}) scale(${w / 100},${d / 100})`);
      g.style.setProperty('--color', color);
      g.style.setProperty('--tint', `${18 + 82 * amount}%`);
      g.innerHTML = column(height, 100 * rise / (d * height));
      tower.element = g;
      g.onpointerenter = e => { if (!drag && e.pointerType === 'mouse') preview(file); };
      g.onpointerleave = () => preview(null);
      g.onclick = () => pick(file);
      svg.append(g);
    }
    fit();
  }

  function point() {
    tag.hidden = true;
    if (!active || drag) return;
    const { width, height } = frame.getBoundingClientRect();
    const x = dx + width / 2 + (active.x - bounds.x) * bounds.scale;
    const y = dy + bounds.middle + (active.y - active.rise - bounds.y) * bounds.scale;
    if (x < 12 || x > width - 12 || y < 62 || y > height) return;
    tag.hidden = false;
    const left = Math.min(width - tag.offsetWidth - 8, Math.max(8, x - tag.offsetWidth / 2));
    tag.style.left = `${left}px`;
    tag.style.top = `${y - 24}px`;
    tag.style.setProperty('--pin', `${x - left}px`);
  }

  function highlight(entry, marked) {
    const folder = entry?.folder;
    active = towers.find(t => t.file === entry);
    for (const { file, element } of towers) {
      element.classList.toggle('hot', marked && file === entry);
      element.classList.toggle('muted', !!folder && file.group !== entry);
    }
    if (active) {
      tag.style.setProperty('--color', active.color);
      tag.querySelector('bdi').textContent = entry.name;
      tag.querySelector('span').textContent = bytes(entry.size);
    }
    point();
  }

  function position() {
    const { width, height } = frame.getBoundingClientRect();
    const unit = Math.min(width * (width < 600 ? .9 : .85) / bounds.width, (height - 190) / bounds.height, 1.7) * zoom;
    // The label above the tallest block takes more room than the zoom buttons below.
    bounds.middle = height / 2 + 17;
    bounds.scale = unit;
    const clamp = (v, size) => Math.sign(v) * Math.min(Math.abs(v), size * unit * (1 - 1 / zoom) / 2);
    dx = clamp(dx, bounds.width);
    dy = clamp(dy, bounds.height);
    const x = width / 2 + dx - bounds.x * unit, y = bounds.middle + dy - bounds.y * unit;
    canvas.style.transform = svg.style.transform = `translate(${x}px,${y}px) scale(${unit * 1000 / width})`;
    frame.classList.toggle('zoomed', zoom > 1);
    document.querySelector('#fit').textContent = `${zoom * 100}%`;
    document.querySelector('#out').disabled = zoom === 1;
    document.querySelector('#in').disabled = zoom === 3;
    point();
  }

  function fit() {
    zoom = 1;
    position();
  }
  document.querySelector('#in').onclick = () => { zoom += .25; position(); };
  document.querySelector('#out').onclick = () => { zoom -= .25; position(); };
  document.querySelector('#fit').onclick = fit;
  frame.onpointerdown = event => {
    if (zoom > 1) drag = { x: event.clientX - dx, y: event.clientY - dy };
  };
  frame.onpointermove = event => {
    if (!drag) return;
    const x = event.clientX - drag.x, y = event.clientY - drag.y;
    if (!frame.hasPointerCapture(event.pointerId) && Math.hypot(x - dx, y - dy) < 4) return;
    frame.setPointerCapture(event.pointerId);
    frame.classList.add('dragging');
    dx = x;
    dy = y;
    position();
  };
  frame.onpointerup = frame.onpointercancel = () => {
    drag = null;
    frame.classList.remove('dragging');
    point();
  };
  frame.onclick = event => { if (event.target === svg || event.target === frame && zoom === 1) pick(null); };
  new ResizeObserver(position).observe(frame);

  for (const button of document.querySelectorAll('.switch button')) button.onclick = () => {
    flat = button.id === 'plan';
    document.querySelector('#plan').ariaPressed = String(flat);
    document.querySelector('#standing').ariaPressed = String(!flat);
    document.querySelector('#key').textContent = flat ? 'Darker blocks are larger files.' : 'Each block is a file. Taller means larger.';
    town?.setView(flat ? '2d' : '3d');
    draw();
    preview(null);
  };

  return {
    highlight,
    set(files) {
      town?.set([]);
      towers.splice(0, towers.length, ...Plots.arrange(files));
      town?.set(towers.map((_, i) => ({ id: String(i), state: 'file' })));
      draw();
    },
  };
}
