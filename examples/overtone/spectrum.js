// A seekable spectrum. An AnalyserNode only measures what has already played, whereas
// every slice of the waterfall needs to work with the transport stopped, too.
const low = 20, high = 20000;
const frequencyAt = x => low * (high / low) ** x;
const positionOf = hz => Math.log(hz / low) / Math.log(high / low);
const decibels = power => 10 * Math.log10(power);
const floorDB = -96;
const level = db => Math.max(0, Math.min(1, 1 - db / floorDB));

function analyse(buffer) {
  const size = 8192, half = size / 2;
  const binHz = buffer.sampleRate / size;
  const samples = new Float32Array(size);
  const real = new Float64Array(size), imag = new Float64Array(size);
  const power = new Float64Array(half);
  const cos = Float64Array.from(real, (_, i) => Math.cos(2 * Math.PI * i / size));
  const sin = Float64Array.from(real, (_, i) => Math.sin(2 * Math.PI * i / size));
  const reversed = new Uint16Array(size);
  for (let i = 1; i < size; i++) reversed[i] = (reversed[i >> 1] >> 1) | (i & 1 ? half : 0);

  function transform(channel, start) {
    // Starting a source may detach arrays returned by getChannelData. Read just this window.
    buffer.copyFromChannel(samples, channel, start);
    // Hann window, normalised so a full-scale sine at a bin centre reads 0 dBFS.
    for (let i = 0; i < size; i++) real[reversed[i]] = samples[i] * (1 - cos[i]) * 2 / size;
    imag.fill(0);
    for (let stride = 1; stride < size; stride *= 2) {
      for (let i = 0; i < size; i += 2 * stride) {
        for (let j = i, k = 0; j < i + stride; j++, k += half / stride) {
          const pair = j + stride;
          const r = real[pair] * cos[k] + imag[pair] * sin[k];
          const s = imag[pair] * cos[k] - real[pair] * sin[k];
          real[pair] = real[j] - r;
          imag[pair] = imag[j] - s;
          real[j] += r;
          imag[j] += s;
        }
      }
    }
    // Average powers rather than samples: opposite phases in left and right still count.
    for (let i = 0; i < half; i++) power[i] += (real[i] ** 2 + imag[i] ** 2) / buffer.numberOfChannels;
  }

  const bins = 384;
  const edges = Float64Array.from({ length: bins + 1 }, (_, i) => frequencyAt(i / bins) / binHz);
  return function at(seconds) {
    const start = Math.max(0, Math.min(buffer.length - size, Math.round(seconds * buffer.sampleRate) - half));
    power.fill(0);
    for (let i = 0; i < buffer.numberOfChannels; i++) transform(i, start);

    // Narrow bands interpolate between FFT bins. Wide bands keep the strongest partial.
    const bands = new Float32Array(bins);
    for (let i = 0; i < bins; i++) {
      const centre = (edges[i] + edges[i + 1]) / 2, left = Math.floor(centre);
      let peak = power[left] + (power[left + 1] - power[left]) * (centre - left);
      for (let j = Math.ceil(edges[i]); j < edges[i + 1]; j++) peak = Math.max(peak, power[j]);
      bands[i] = decibels(peak);
    }
    let best = Math.ceil(edges[0]);
    for (let i = best + 1; i <= edges[bins]; i++) if (power[i] > power[best]) best = i;
    // Fit a parabola to the peak and its neighbours in dB for a sub-bin pitch estimate.
    const a = decibels(power[best - 1]), b = decibels(power[best]), c = decibels(power[best + 1]);
    const offset = (a - c) / (2 * (a - 2 * b + c));
    const shift = Math.abs(offset) <= .5 ? offset : 0;
    return { bands, hz: (best + shift) * binHz, db: shift ? b - (a - c) * shift / 4 : b };
  };
}

// Keep the strongest of four bands for each of the 96 meters.
function meterLevels(bands, row) {
  for (let i = 0; i < row.length; i++) {
    const j = i * 4;
    row[i] = level(Math.max(bands[j], bands[j + 1], bands[j + 2], bands[j + 3]));
  }
  return row;
}

function noteOf(hz) {
  const notes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const key = Math.round(69 + 12 * Math.log2(hz / 440));
  return notes[key % 12] + (Math.floor(key / 12) - 1);
}
