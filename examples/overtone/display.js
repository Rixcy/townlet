const $ = selector => document.querySelector(selector);

function surface(canvas, software = false) {
  const ctx = canvas.getContext('2d', { willReadFrequently: software });
  const ratio = software ? 1 : Math.min(2, devicePixelRatio);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.scale(ratio, ratio);
  return { ctx, width, height };
}

function display(isolate) {
  const levels = new Float32Array(96);
  const meters = $('#meters'), band = $('#band'), probe = $('#probe');
  const town = accelerated() ? townDiagram(meters, meterBank(levels), '2d') : null;
  const palette = Array.from(levels, (_, i) => phosphor(i / (levels.length - 1)));
  const count = 48;

  let ctx, width, height, left, right, bottom, range, depth, gradient, span = 3, waterfall = true;
  let spectrum, duration, time = 0, loop, current, cursor, holding = false;
  const cache = new Map();

  function resize() {
    ({ ctx, width, height } = surface($('#traces'), !town));
    left = width < 560 ? 38 : 46;
    right = width - left;
    bottom = height - 32;
    range = (bottom - 18) * (waterfall ? .55 : 1);
    depth = bottom - 18 - range;
    gradient = ctx.createLinearGradient(left, bottom, right, bottom - depth * 1.5);
    for (let i = 0; i <= 4; i++) gradient.addColorStop(i / 4, phosphor(i / 4));
    meters.style.left = band.style.left = `${left}px`;
    meters.style.width = band.style.width = `${right - left}px`;
    meters.style.top = `${bottom - range}px`;
    meters.style.transform = `scaleY(${2 * range / (right - left)})`;
    band.style.height = `${bottom}px`;
    grid();
    draw();
  }

  function grid() {
    const { ctx } = surface($('#axes'));
    ctx.strokeStyle = '#ffffff12';
    ctx.fillStyle = '#94959e';
    ctx.font = `${width < 560 ? 10 : 12}px ${getComputedStyle(document.body).getPropertyValue('--mono')}`;
    ctx.lineWidth = 1;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.beginPath();
    const steps = range < 75 ? 2 : range < 180 ? 4 : 8;
    for (let i = 0; i <= steps; i++) {
      const y = bottom - (1 - i / steps) * range;
      ctx.moveTo(left - 4, y);
      ctx.lineTo(right, y);
      ctx.fillText(`${floorDB * i / steps}`, left - (width < 560 ? 8 : 13), y);
    }
    if (waterfall) {
      ctx.textAlign = 'left';
      for (let i = 0; i <= 2; i++) {
        const t = i / 2, y = bottom - depth * t, edge = (right - left) * t * .08;
        ctx.moveTo(left + edge, y);
        ctx.lineTo(right + 4, y);
        ctx.fillText(t ? `+${span * t}s` : 'Now', right + 6, y);
      }
    }
    ctx.textAlign = 'center';
    const frequencies = width < 560 ? [20, 100, 500, 2000, 10000, 20000] : [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
    for (const hz of frequencies) {
      const t = positionOf(hz), x = left + t * (right - left);
      ctx.moveTo(x, bottom + 5);
      ctx.lineTo(x, bottom);
      ctx.lineTo(x + (.5 - t) * (right - left) * (waterfall ? .16 : 0), 18);
      const label = hz >= 1000 ? `${hz / 1000}k` : `${hz}`;
      ctx.fillText(hz === 20 ? '20 Hz' : label, x, bottom + 22);
    }
    ctx.stroke();
  }

  // The front row is now. The other rows are short FFT windows in the *upcoming* audio.
  // Reuse fixed-time slices as they approach the front and keep only the visible window.
  function landscape() {
    const step = span / count;
    const last = Math.floor(time / step) + count;
    for (const index of cache.keys()) if (index <= last - count || index > last) cache.delete(index);
    // Tint the whole field in one pass. A separate gradient on every curve is much
    // more work for a software renderer than a bank of one-pixel lines.
    ctx.lineJoin = 'round';
    ctx.lineWidth = town ? 1.35 : 1;
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#0004';
    for (let i = last; i > last - count; i--) {
      const seconds = i * step;
      if (!loop && seconds >= duration) continue;
      if (!cache.has(i)) cache.set(i, meterLevels(spectrum(seconds % duration).bands, new Float32Array(levels.length)));
      const row = cache.get(i);
      const t = (seconds - time) / span;
      const y = bottom - depth * t;
      const x = left + (right - left) * .08 * t;
      const dx = (width - x * 2) / row.length;
      const rise = range * (1 - t * .08);
      ctx.beginPath();
      ctx.moveTo(x, y - rise * row[0]);
      for (let j = 0; j < row.length; j++) {
        const a = row[j], b = row[j + 1] ?? a;
        ctx.quadraticCurveTo(x + (j + .5) * dx, y - rise * a, x + (j + 1) * dx, y - rise * (a + b) / 2);
      }
      ctx.globalAlpha = 1 - t * .3;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineTo(width - x, y);
      ctx.lineTo(x, y);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
  }

  function readings() {
    if (!current) return;
    const pointed = cursor != null;
    const hz = pointed ? frequencyAt(cursor) : current.hz;
    const db = pointed ? current.bands[Math.min(current.bands.length - 1, Math.floor(cursor * current.bands.length))] : current.db;
    const silent = !Number.isFinite(db) || db < -120;
    const text = hz.toFixed(hz < 1000 ? 1 : 0);
    $('#pitch').textContent = pointed ? 'Frequency' : 'Peak frequency';
    $('#amplitude').textContent = pointed ? 'Band level' : 'Peak level';
    $('#hz').textContent = silent && !pointed ? '–' : text;
    $('#note').textContent = silent && !pointed ? '' : noteOf(hz);
    $('#db').textContent = silent ? '−∞' : db.toFixed(1).replace('-', '−');
    probe.hidden = !pointed;
    if (pointed) {
      const x = left + cursor * (right - left);
      probe.style.left = `${x}px`;
      const caption = `${text} Hz`;
      band.setAttribute('aria-valuetext', caption);
      probe.firstElementChild.textContent = caption;
      probe.firstElementChild.style.left = `${Math.max(44 - x, Math.min(0, width - 44 - x))}px`;
    }
  }

  function draw() {
    if (!spectrum || !ctx) return;
    current = spectrum(time);
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, width, height);
    if (waterfall) landscape();
    meterLevels(current.bands, levels);
    const strength = waterfall ? .65 : 1;
    if (town) {
      meters.style.opacity = strength;
      town.apply({ type: 'stat', id: 'peak', label: 'Peak frequency (Hz)', value: current.db > -120 ? current.hz : 0 });
    } else {
      const pitch = (right - left) / levels.length;
      ctx.globalAlpha = strength;
      for (let i = 0; i < levels.length; i++) {
        ctx.fillStyle = palette[i];
        ctx.fillRect(left + (i + .13) * pitch, bottom, pitch * .74, -range * levels[i]);
      }
      ctx.globalAlpha = 1;
    }
    readings();
  }

  for (const button of document.querySelectorAll('#span button')) button.onclick = () => {
    span = Number(button.value);
    for (const choice of document.querySelectorAll('#span button')) choice.ariaPressed = String(choice === button);
    cache.clear();
    grid();
    draw();
  };
  for (const button of document.querySelectorAll('.switch button')) button.onclick = () => {
    waterfall = button.id === 'waterfall';
    $('#waterfall').ariaPressed = String(waterfall);
    $('#spectrum').ariaPressed = String(!waterfall);
    $('#span').hidden = !waterfall;
    resize();
  };

  function inspect(x) {
    cursor = x;
    if (holding) isolate(frequencyAt(x));
    readings();
  }
  function release() {
    if (holding) isolate(null);
    holding = false;
    inspect(null);
  }
  band.onpointermove = event => {
    if (!holding && event.pointerType !== 'mouse') return;
    const bounds = band.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    band.value = x * 1000;
    inspect(x);
  };
  band.onpointerdown = event => {
    if (event.button || !spectrum) return;
    event.preventDefault();
    band.setPointerCapture(event.pointerId);
    holding = true;
    band.onpointermove(event);
  };
  band.onpointerleave = () => { if (!holding) inspect(null); };
  band.onlostpointercapture = band.onblur = window.onblur = release;
  band.onfocus = band.oninput = () => inspect(band.value / 1000);
  band.onkeydown = event => {
    if (event.key === 'Enter' && !event.repeat) { holding = true; inspect(band.value / 1000); }
  };
  band.onkeyup = event => { if (event.key === 'Enter') release(); };
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !holding) return;
    event.preventDefault();
    release();
  });
  new ResizeObserver(resize).observe($('#graph'));

  return {
    load(buffer) {
      release();
      spectrum = analyse(buffer);
      duration = buffer.duration;
      cache.clear();
    },
    show(seconds, repeat) {
      time = seconds;
      loop = repeat;
      draw();
    },
  };
}
