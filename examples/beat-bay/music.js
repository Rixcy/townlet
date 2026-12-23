// Each row gates a part for one bar. Underneath it the harmony and melody keep moving.
// The numbers in a bar are MIDI notes: bass root, piano voicing, then the horn riff.
const songs = [
  {
    name: 'Mango Swing', bpm: 106, swing: 0.14,
    rows: {
      Drums:  'x... x..x ..x. x...',
      Shaker: '..x. .xx. ..x. .x.x',
      Bass:   'x..x ..x. x..x ..x.',
      Keys:   '..x. ..x. ..x. ..x.',
      Bells:  '.... .x.. .x.. ...x',
      Brass:  'x... ...x x... .x..',
    },
    bars: [
      [29, [57, 60, 64, 67], [72, 76, 74, 72]],
      [31, [55, 59, 62, 64], [71, 69, 67, 69]],
      [40, [55, 59, 62, 67], [71, 74, 76, 79]],
      [33, [55, 60, 64, 71], [76, 72, 69, 67]],
      [29, [57, 60, 64, 67], [72, 76, 74, 72]],
      [31, [55, 59, 62, 64], [71, 69, 67, 62]],
      [36, [55, 59, 64, 67], [64, 67, 72, 71]],
      [36, [58, 60, 64, 69], [69, 67, 64, 67]],
    ],
  },
  {
    name: 'Neon Reef', bpm: 124, swing: 0.025, disco: true,
    rows: {
      Drums:  'x... x... x... x..x',
      Shaker: 'x.xx x.x. x.xx x.xx',
      Bass:   '..xx ..x. ..xx ..x.',
      Keys:   'x..x ..x. .x.. ..x.',
      Bells:  '..x. x..x ..x. x..x',
      Brass:  '.x.. ..x. x..x ....',
    },
    bars: [
      [38, [53, 57, 60, 64], [69, 72, 74, 77]],
      [34, [53, 57, 62, 65], [74, 72, 69, 65]],
      [29, [53, 57, 60, 67], [69, 72, 79, 77]],
      [36, [55, 58, 62, 64], [76, 74, 72, 67]],
    ],
  },
  {
    name: 'Lazy Lagoon', bpm: 84, swing: 0.23,
    rows: {
      Drums:  'x... x..x .x.. x.x.',
      Shaker: '.xx. ..x. .xx. ..xx',
      Bass:   'x... .x.x ..x. ...x',
      Keys:   'x... ..x. ...x ..x.',
      Bells:  '...x ...x x... ..x.',
      Brass:  '..x. .... .x.. x...',
    },
    bars: [
      [33, [55, 60, 64, 71], [64, 67, 69, 72]],
      [38, [54, 60, 64, 69], [69, 67, 66, 62]],
      [31, [55, 59, 62, 66], [67, 71, 69, 66]],
      [40, [55, 59, 62, 66], [64, 62, 59, 62]],
    ],
  },
];

function islandSynth(ctx, { channels, bpm }) {
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -14;
  master.knee.value = 10;
  master.ratio.value = 4;
  master.release.value = 0.18;
  master.connect(ctx.destination);

  function filter(to, type, hz, q = 0.7) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    node.connect(to);
    return node;
  }

  const echo = ctx.createDelay();
  echo.delayTime.value = 45 / bpm;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.23;
  echo.connect(filter(feedback, 'lowpass', 2400));
  feedback.connect(echo);
  feedback.connect(master);
  const tracks = {};
  for (const [part, pan] of Object.entries({ Bass: 0, Keys: 0.26, Bells: 0.34, Brass: -0.24, Drums: 0, Shaker: -0.25 })) {
    const track = tracks[part] = ctx.createGain();
    track.gain.value = channels[part].on ? 1 : 0;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    track.connect(panner).connect(master);
    if (['Keys', 'Bells', 'Brass'].includes(part)) panner.connect(echo);
  }

  function level(channel, on, at = ctx.currentTime) {
    tracks[channel.name].gain.setTargetAtTime(on ? 1 : 0, at, 0.005);
  }

  function cancel(at) {
    for (const track of Object.values(tracks)) track.gain.cancelScheduledValues(at);
  }

  const voices = [];
  const white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = white.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function sound(source, to, t, length, volume, attack) {
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(volume, t + attack);
    if (attack < length / 2) envelope.gain.exponentialRampToValueAtTime(volume * 0.32, t + length / 2);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + length);
    source.connect(envelope).connect(to);
    source.start(t);
    source.stop(t + length);
    voices.push(source);
  }

  function tone(to, type, hz, t, length, volume, attack = 0.004, from = hz) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(hz, t + 0.047);
    sound(osc, to, t, length, volume, attack);
  }

  function noise(to, hz, t, length, volume, attack = 0.002) {
    const hiss = ctx.createBufferSource();
    hiss.buffer = white;
    hiss.loop = true;
    hiss.playbackRate.value = 0.92 + Math.random() * 0.16;
    sound(hiss, filter(to, 'highpass', hz), t, length, volume, attack);
  }

  function kick(to, t) {
    tone(to, 'sine', 49, t, 0.36, 0.68, 0.002, 148);
    noise(to, 2800, t, 0.024, 0.11);
  }

  function snare(to, t, v) {
    tone(to, 'triangle', 168, t, 0.17, 0.26 * v, 0.002, 255);
    noise(to, 1300, t, 0.07, 0.27 * v);
    noise(to, 1900, t + 0.013, 0.19, 0.2 * v);
  }

  const pitch = (note) => 440 * 2 ** ((note - 69) / 12);

  function play(channel, song, tick, t, beat) {
    const i = tick % 16;
    const [root, chord, riff] = song.bars[Math.floor(tick / 16) % song.bars.length];
    const to = tracks[channel.name];
    const accent = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.9 : 0.78;
    switch (channel.name) {
      case 'Drums':
        if (i % 8 === 4 || i === 15) snare(to, t, i === 15 ? 0.49 : 1);
        if (i !== 15 && (i % 8 !== 4 || song.disco)) kick(to, t);
        break;
      case 'Shaker':
        noise(filter(to, 'lowpass', 11900), 5600, t, i % 4 === 2 ? 0.119 : 0.078, i % 4 === 2 ? 0.14 : 0.071, 0.009);
        break;
      case 'Bass': {
        const hz = pitch(root + [0, 0, 12, 0, 7, 0, 12, 7, 0, 0, 7, 0, 12, 0, 7, 12][i]);
        const short = channel.steps[(i + 1) % 16] || i % 2;
        const length = beat * (short ? 0.29 : 0.68);
        const body = filter(to, 'lowpass', 1050, 2);
        body.frequency.setValueAtTime(1050, t);
        body.frequency.exponentialRampToValueAtTime(180, t + length * 0.76);
        tone(body, 'sawtooth', hz, t, length, 0.2 * accent, 0.009, hz * 1.03);
        tone(to, 'sine', hz, t, length, 0.15 * accent, 0.009);
        break;
      }
      case 'Keys':
        chord.forEach((note, j) => {
          const at = t + j * 0.006;
          tone(to, 'triangle', pitch(note), at, beat * 0.82, 0.087 * accent, 0.008);
          tone(to, 'sine', pitch(note) * 2.01, at, 0.16, 0.029 * accent);
        });
        break;
      case 'Bells': {
        const hz = pitch(chord[[0, 2, 3, 1, 2, 3, 2, 1][i % 8]] + 12);
        tone(to, 'sine', hz, t, 0.53, 0.108 * accent, 0.007);
        tone(to, 'sine', hz * 2.01, t, 0.21, 0.033 * accent);
        tone(to, 'sine', hz * 4.08, t, 0.065, 0.019 * accent);
        break;
      }
      case 'Brass': {
        const hz = pitch(riff[Math.floor(i / 4)]);
        const length = beat * (channel.steps[(i + 1) % 16] ? 0.32 : 0.77);
        const horn = filter(to, 'lowpass', 1700, 1.5);
        horn.frequency.setValueAtTime(650, t);
        horn.frequency.linearRampToValueAtTime(2100, t + 0.04);
        horn.frequency.exponentialRampToValueAtTime(600, t + length);
        tone(horn, 'sawtooth', hz, t, length, 0.122 * accent, 0.034, hz * 0.94);
        tone(horn, 'triangle', hz * 1.006, t, length, 0.115 * accent, 0.027, hz * 0.95);
        break;
      }
    }
  }

  function roll(left, t, beat) {
    if (left === 16) {
      const sweep = filter(master, 'bandpass', 310, 1);
      sweep.frequency.setValueAtTime(310, t);
      sweep.frequency.exponentialRampToValueAtTime(8800, t + 4 * beat);
      noise(sweep, 260, t, 4.9 * beat, 0.28, 3.96 * beat);
    }
    const volume = 0.85 - left * 0.032;
    if (left <= 8 || left % 2 === 0) snare(master, t, volume);
    if (left <= 4) snare(master, t + beat / 8, volume * 0.8);
  }

  function crash(t) {
    kick(master, t);
    noise(master, 3800, t, 1.34, 0.22);
  }

  return { play, level, roll, crash, echo, master, cancel, voices };
}

function makeBand(onStep) {
  // This order also sets the plots around the DJ.
  const names = ['Bass', 'Keys', 'Bells', 'Brass', 'Drums', 'Shaker'];
  const channels = Object.fromEntries(names.map((name) => [name, { name, id: name.toLowerCase(), hit: 0, note: 0 }]));
  const band = { channels, playing: false, motion: true, beat: 0, pulse: 0, lift: 0, select, remix, toggle, play, pause, rescore };
  const queue = [];
  let ctx, synth, timer, frame, current, next, at, dropAt;

  function select(index) {
    band.song = songs[(index + songs.length) % songs.length];
    band.bpm = band.song.bpm;
    for (const channel of Object.values(channels)) {
      channel.steps = pattern(band.song, channel.name);
      channel.on = true;
      channel.hit = 0;
      channel.struck = -1;
    }
    next = 0;
    dropAt = -1;
    band.beat = band.pulse = band.lift = 0;
    current = null;
    queue.length = 0;
    if (synth) {
      synth.master.disconnect();
      synth.echo.disconnect();
      synth = islandSynth(ctx, band);
      at = ctx.currentTime + 0.04;
      if (band.playing) schedule();
    }
  }

  function pattern(song, name) {
    return [...song.rows[name].replaceAll(' ', '')].map((char) => char === 'x');
  }

  function remix() {
    // Splice two half-bars from the other arrangements, keeping the downbeat intact.
    for (const channel of Object.values(channels)) {
      const pick = () => pattern(songs[Math.floor(Math.random() * songs.length)], channel.name);
      channel.steps = pick().slice(0, 8).concat(pick().slice(8));
    }
    rescore();
  }

  function toggle(channel) {
    channel.on = !channel.on;
    channel.hit = 0;
    synth?.level(channel, channel.on);
  }

  // Keep enough music in the audio thread for a slow 3D frame. An edit replaces
  // only future steps, so it still takes effect on the very next subdivision.
  function rescore({ drop = false } = {}) {
    if (!synth) return;
    const first = queue.findIndex((step) => step.at > ctx.currentTime + 0.02);
    if (first !== -1) {
      at = queue[first].at;
      next = queue[first].tick;
      synth.cancel(at);
      for (const step of queue.splice(first)) for (const voice of step.voices) voice.stop();
    }
    if (drop) dropAt = Math.ceil(next / 4) * 4 + 16;
    synth.echo.delayTime.setTargetAtTime(45 / band.bpm, ctx.currentTime, 0.06);
    if (band.playing) schedule();
  }

  // Only the audio clock keeps time. Queue pictures with the sounds, then show them
  // when the speaker reaches each step, even if the scene missed a frame.
  function schedule() {
    at = Math.max(at, ctx.currentTime);
    const until = ctx.currentTime + 2.5;
    while (at < until) {
      const beat = 60 / band.bpm;
      const length = beat / 4 * (1 + (next % 2 ? -1 : 1) * band.song.swing);
      const left = dropAt - next;
      const roll = left > 0 && left <= 16;
      const hits = [];
      if (roll) synth.roll(left, at, beat);
      if (!left) synth.crash(at);
      for (const channel of Object.values(channels)) {
        if (!left) synth.level(channel, true, at);
        if (!channel.steps[next % 16]) continue;
        if (roll && (left <= 4 || ['Drums', 'Bass'].includes(channel.name))) continue;
        if (left !== 0 || channel.name !== 'Drums') synth.play(channel, band.song, next, at, beat);
        hits.push(channel);
      }
      queue.push({ at, tick: next++, length, hits, left, voices: synth.voices.splice(0) });
      at += length;
    }
  }

  function draw() {
    const now = ctx.currentTime;
    while (queue.length && queue[0].at <= now) {
      current = queue.shift();
      if (current.left === 0) {
        dropAt = -1;
        for (const channel of Object.values(channels)) channel.on = true;
      }
      for (const channel of current.hits) {
        channel.note++;
        if (channel.on) channel.struck = current.at;
      }
      if (!current.left || !queue.length || queue[0].at > now) onStep(current);
    }
    if (current && band.motion) {
      const fraction = Math.min(1, (now - current.at) / current.length);
      band.beat = (current.tick + fraction) / 4;
      band.pulse = (1 - band.beat % 1) ** 3;
      band.lift = current.left > 0 ? Math.max(0, 1 - (current.left - fraction) / 16) : 0;
      for (const channel of Object.values(channels)) {
        channel.hit = channel.on ? Math.max(0, 1 - (now - channel.struck) * 4.2) ** 2 : 0;
      }
    }
    frame = requestAnimationFrame(draw);
  }

  async function play() {
    if (band.playing) return;
    if (!ctx) {
      ctx = new AudioContext();
      synth = islandSynth(ctx, band);
      at = ctx.currentTime + 0.04;
    }
    band.playing = true;
    await ctx.resume();
    if (!band.playing || timer) return;
    schedule();
    timer = setInterval(schedule, 100);
    draw();
  }

  function pause() {
    band.playing = false;
    clearInterval(timer);
    timer = null;
    cancelAnimationFrame(frame);
    ctx?.suspend();
    band.pulse = 0;
    for (const channel of Object.values(channels)) channel.hit = 0;
  }

  select(0);
  return band;
}
