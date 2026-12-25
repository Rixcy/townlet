// Parallax, eight bars at 80 BPM. Render the demo track once so playback, scrubbing and
// analysis all use the same stereo samples, exactly as they do for a file from disk.
function parallax() {
  const rate = 44100, beat = .75;
  const ctx = new OfflineAudioContext(2, 24 * rate, rate);
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -16;
  master.ratio.value = 3;
  master.attack.value = .006;
  master.release.value = .18;
  master.connect(ctx.destination);

  function tone(type, note, time, sustain, volume, pan = 0, slide = 0) {
    const osc = ctx.createOscillator();
    const pitch = 440 * 2 ** ((note - 69) / 12);
    osc.type = type;
    osc.frequency.setValueAtTime(pitch + slide, time);
    osc.frequency.exponentialRampToValueAtTime(pitch, time + .065);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + .009);
    gain.gain.exponentialRampToValueAtTime(.0001, time + sustain);
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    if (type === 'sawtooth') {
      const filter = ctx.createBiquadFilter();
      filter.frequency.setValueAtTime(850, time);
      filter.frequency.exponentialRampToValueAtTime(4700, time + .32);
      filter.frequency.exponentialRampToValueAtTime(500, time + sustain);
      osc.connect(filter).connect(gain);
    } else osc.connect(gain);
    gain.connect(stereo).connect(master);
    osc.start(time);
    osc.stop(time + sustain);
  }

  const noise = ctx.createBuffer(1, rate, rate);
  const samples = noise.getChannelData(0);
  let seed = 127;
  for (let i = 0; i < samples.length; i++) {
    seed = (seed * 16807) % 2147483647;
    samples[i] = seed / 1073741824 - 1;
  }
  function brush(time, hz, amount, length, end = hz) {
    const voice = ctx.createBufferSource();
    voice.buffer = noise;
    voice.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(hz, time);
    filter.frequency.exponentialRampToValueAtTime(end, time + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(amount, time);
    gain.gain.exponentialRampToValueAtTime(.0001, time + length);
    voice.connect(filter).connect(gain).connect(master);
    voice.start(time, time % .4, length);
  }

  // Bass, chord, then a syncopated glass lead. The replies cross the stereo field.
  const changes = [
    [38, [57, 60, 64, 65], [81, 76, 77, 72]],
    [34, [53, 57, 60, 62], [74, 72, 69, 77]],
    [41, [57, 60, 65, 67], [81, 84, 79, 76]],
    [36, [55, 58, 62, 64], [74, 79, 76, 72]],
    [38, [53, 57, 60, 64], [69, 76, 81, 84]],
    [34, [53, 57, 60, 65], [86, 81, 77, 72]],
    [33, [52, 55, 60, 64], [76, 79, 84, 83]],
    [36, [55, 58, 62, 65], [81, 79, 74, 76]],
  ];
  changes.forEach(([root, chord, melody], bar) => {
    const at = bar * 3;
    for (const step of [0, 1.75, 2.5]) {
      const t = at + beat * step;
      tone('sine', 29, t, .52, .52, 0, 126);
      tone('triangle', root, t + .04, 1.55, .3);
      tone('triangle', root + 12, t + .05, .77, .075);
    }
    for (const step of [1, 3]) {
      brush(at + beat * step, 1800, .18, .38);
      tone('sine', 54, at + beat * step, .3, .14, 0, 55);
    }
    brush(at, 5400, .042, 2.9, 400);
    brush(at + beat * 2, 850, .025, 2.5, 7200);
    for (let i = 0; i < 8; i++) brush(at + beat * i / 2, 9600, i % 2 ? .066 : .027, i % 4 === 3 ? .31 : .13);
    chord.forEach((key, i) => {
      const pan = i % 2 ? .58 : -.58;
      tone('triangle', key, at + i * .017, 4.8, .093, pan);
      tone('sine', key - .07, at + i * .017, 4.1, .067, -pan);
      tone('sawtooth', key + .04, at + i * .017, 4.5, .033, -pan);
    });
    melody.forEach((note, i) => {
      const t = at + beat * [0, .75, 1.5, 2.75][i];
      tone('triangle', note, t, 1.47, .11, -.22);
      tone('sine', note + 19, t, .75, .036, .26);
      tone('sine', note, t + beat * .75, 1.8, .044, .72);
      tone('sine', note, t + beat * 1.5, 2, .025, -.76);
    });
  });
  return ctx.startRendering();
}
