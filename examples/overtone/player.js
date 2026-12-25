const play = $('#play'), seek = $('#seek'), volume = $('#volume');
const chart = display(isolate);
let audio, buffer, source, output, dry, wet, filter;
let started, offset = 0, loop = true, audition, lastVolume = 70;
let frame, peaks, timeline;

function clock(seconds) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

// Reduce the full track once, not on each frame or window resize.
function envelope() {
  peaks = new Float32Array(2048);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      const bin = Math.floor(i * peaks.length / samples.length);
      peaks[bin] = Math.max(peaks[bin], Math.abs(samples[i]));
    }
  }
}

function waveform(progress) {
  if (!timeline) return;
  const { ctx, width, height } = timeline;
  const bars = Math.floor(width / 4);
  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < bars; i++) {
    const a = Math.floor(i * peaks.length / bars), b = Math.ceil((i + 1) * peaks.length / bars);
    const h = Math.max(2, Math.min(1, Math.max(...peaks.subarray(a, b))) * (height - 4));
    ctx.fillStyle = i / bars < progress ? '#ff734f' : '#797b84';
    ctx.fillRect((i + .25) * width / bars, (height - h) / 2, 2, h);
  }
  ctx.fillStyle = '#ff815b';
  ctx.fillRect(progress * (width - 2), 0, 2, height);
}

function position() {
  if (!source) return offset;
  const t = offset + audio.currentTime - started;
  return loop ? t % buffer.duration : Math.min(t, buffer.duration);
}

function update() {
  if (!buffer) return;
  const t = position();
  seek.value = t;
  seek.setAttribute('aria-valuetext', `${clock(t)} of ${clock(buffer.duration)}`);
  $('#elapsed').textContent = clock(t);
  waveform(t / buffer.duration);
  chart.show(t, loop);
}

new ResizeObserver(() => {
  timeline = surface($('#wave'));
  if (buffer) waveform(position() / buffer.duration);
}).observe($('#wave'));

function sound() {
  if (!audio) {
    audio = new AudioContext();
    output = audio.createGain();
    output.gain.value = volume.value / 100;
    output.connect(audio.destination);
    dry = audio.createGain();
    dry.connect(output);
    filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.5;
    wet = audio.createGain();
    wet.gain.value = 0;
    filter.connect(wet).connect(output);
  }
  if (audio.state !== 'running') audio.resume();
}

function transport(playing, seconds) {
  cancelAnimationFrame(frame);
  if (source) {
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
  }
  offset = seconds;
  if (playing) {
    sound();
    if (offset >= buffer.duration) offset = 0;
    source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(dry);
    source.connect(filter);
    started = audio.currentTime;
    source.start(0, offset);
    source.onended = () => transport(false, buffer.duration);
    let last = 0;
    function tick(now) {
      if (now - last >= 30) { last = now; update(); }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  play.classList.toggle('playing', playing);
  play.ariaLabel = playing ? 'Pause' : 'Play';
  play.title = `${play.ariaLabel} (Space)`;
  update();
}

// Listen through a movable band-pass filter. If stopped, audition from the playhead and
// return there on release. If playing, blend back into the uninterrupted full mix.
function isolate(hz) {
  const solo = hz !== null;
  if (solo) {
    sound();
    filter.frequency.setTargetAtTime(hz, audio.currentTime, .008);
    if (!source) { audition = offset; transport(true, offset); }
  } else if (audition != null) {
    transport(false, audition);
    audition = null;
  }
  document.body.classList.toggle('solo', solo);
  $('#hint span').textContent = solo ? 'Release to end solo' : 'Hold and drag to isolate a frequency band';
  dry.gain.setTargetAtTime(solo ? 0 : 1, audio.currentTime, .008);
  wet.gain.setTargetAtTime(solo ? 1 : 0, audio.currentTime, .008);
}

play.onclick = () => transport(!source, position());
$('#restart').onclick = () => transport(!!source, 0);
$('#loop').onclick = event => {
  const t = position();
  loop = !loop;
  event.currentTarget.ariaPressed = String(loop);
  if (source) {
    source.loop = loop;
    offset = t;
    started = audio.currentTime;
  }
  update();
};
seek.oninput = () => transport(!!source, seek.valueAsNumber);
seek.onkeydown = event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  seek.valueAsNumber += event.key === 'ArrowRight' ? 1 : -1;
  seek.oninput();
};
volume.oninput = () => {
  const value = volume.valueAsNumber;
  if (value) lastVolume = value;
  if (audio) output.gain.setTargetAtTime(value / 100, audio.currentTime, .008);
  volume.style.setProperty('--vol', `${value}%`);
  $('#mute').classList.toggle('muted', !value);
  $('#mute').ariaLabel = $('#mute').title = value ? 'Mute' : 'Unmute';
};
$('#mute').onclick = () => {
  volume.value = volume.valueAsNumber ? 0 : lastVolume;
  volume.oninput();
};
document.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.target.closest('button')) return;
  event.preventDefault();
  if (!event.repeat) play.click();
});

const sample = parallax();
let request = 0, timeout;
async function load(file) {
  const ticket = ++request;
  const notice = $('#notice');
  clearTimeout(timeout);
  notice.hidden = false;
  notice.textContent = file ? 'Decoding audio on this device…' : 'Rendering Parallax…';
  try {
    if (file && file.size > 50_000_000) throw new RangeError();
    // Decode at a known rate so the spectrum always covers 20 Hz to 20 kHz.
    const track = file ? await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await file.arrayBuffer()) : await sample;
    if (ticket !== request) return;
    buffer = track;
  } catch (error) {
    if (ticket !== request) return;
    notice.textContent = error instanceof RangeError ? 'Choose an audio file of 50 MB or less.' : 'Could not decode that audio. Try an MP3 or WAV file.';
    if (!buffer) $('#sample').hidden = false;
    timeout = setTimeout(() => { notice.hidden = true; }, 4500);
    return;
  }
  notice.hidden = true;
  $('#name').textContent = $('#name').title = file?.name || 'Parallax';
  $('#source').textContent = file ? 'Local file' : 'Sample track';
  $('#sample').hidden = !file;
  $('#duration').textContent = clock(buffer.duration);
  const channels = ['Mono', 'Stereo'][buffer.numberOfChannels - 1] || `${buffer.numberOfChannels} channels`;
  $('#specs').textContent = `${channels}  /  44.1 kHz  /  8192 FFT`;
  seek.max = buffer.duration;
  for (const control of document.querySelectorAll('.transport button, #seek, #band')) control.disabled = false;
  loop = !file;
  $('#loop').ariaPressed = String(loop);
  envelope();
  chart.load(buffer);
  transport(false, 0);
}

$('#open').onclick = () => $('#picker').click();
$('#picker').onchange = event => {
  const file = event.target.files[0];
  if (file) load(file);
  event.target.value = '';
};
$('#sample').onclick = () => load();
document.ondragover = event => event.preventDefault();
document.ondrop = event => {
  event.preventDefault();
  const file = event.dataTransfer.files[0];
  if (file) load(file);
};
load();
