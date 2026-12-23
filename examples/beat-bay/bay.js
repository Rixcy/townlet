// Beat Bay is one Townlet world. A place is a part in the band, the crew are its fans,
// and the moving parts read the same beat clock as the speakers.
function beatBay(band) {
  const front = Math.PI / 4;
  const turn = Math.PI / 2;
  const circle = Math.PI * 2;
  const round = { sides: 24 };
  const smooth = { detail: 2, smooth: true };
  const pair = [-1, 1];

  function palm(k, x, z, scale, lean) {
    k.group({ at: [x, 0, z], scale, lean, sway: 0.025 }, () => {
      for (let i = 0; i < 6; i++) {
        const r = 0.26 - i * 0.019;
        k.post('trunk', [r, 0.51, r * 0.76], [0, i * 0.47, 0], { sides: 8, shade: 0.93 + i * 0.05 });
      }
      for (let i = 0; i < 9; i++) {
        const rise = i % 2 ? 0.66 : 0.22;
        k.group({ at: [0, 2.78, 0], turn: i * 2.4, tilt: -rise, scale: k.random(0.85, 1.15) }, () => {
          const leaf = `leaf.${i % 3}`;
          k.slab(leaf, [[0, 0], [0.4, 0.83], [0.31, 1.12], [-0.31, 1.12], [-0.4, 0.83]], 0.1);
          k.slab(leaf, [[-0.31, 0], [0.31, 0], [0, 1.1]], 0.1, [0, 0, 1.06], { tilt: 0.73, shade: 0.93 });
        });
      }
      for (const side of pair) k.ball('coconut', 0.27, [side * 0.21, 2.65, 0.16]);
    });
  }

  function bushes(k, x, z, size) {
    k.group({ at: [x, 0, z], scale: size }, () => {
      for (const side of [-1, 0, 1]) {
        k.ball(`leaf.${side + 1}`, [0.38, side ? 0.47 : 0.67, 0.45], [side * 0.43, 0.34, 0], { lean: -side * 0.43 });
        k.ball('flower', 0.14, [side * 0.37, side ? 0.57 : 0.86, 0.32], { lit: 'light' });
      }
    });
  }

  function surf(k, radius) {
    k.post('shallow', [radius + 0.71, 0.02], [0, -0.83, 0], { sides: 32, clear: 0.52 });
    k.ring('foam', [radius, 0.14], [0, -0.78, 0], { sides: 32, clear: 0.36 });
    k.group({ at: [0, -0.76, 0] }, () => {
      for (let i = 0; i < radius * 2; i++) {
        const a = k.random(0, circle);
        const r = radius + k.random(0.3, 1.43);
        k.ball('foam', [k.random(0.12, 0.55), 0.023, 0.076], [r * Math.cos(a), 0, r * Math.sin(a)], { turn: front, clear: 0.26 });
      }
    });
  }

  function island(k) {
    surf(k, 5.28);
    k.tile('sand', 0.58, -1.23, { grow: 0.16, round: 0.16 });
    k.tile('honey', 0.42, -0.74, { grow: -0.08, round: 0.11 });
    k.tile('sand', 0.15, -0.4, { grow: -0.11 });
    k.tile('turf', 0.26, -0.29, { grow: -0.28 });
    k.tile('ground', 0.18, -0.17, { grow: -0.23, round: 0.13 });
    for (let i = 0; i < 18; i++) {
      const a = k.random(0, circle);
      const r = k.random(3.1, 4.2);
      k.post('meadow', [k.random(0.15, 0.52), 0.012], [Math.cos(a) * r, 0.01, Math.sin(a) * r]);
    }
    for (let i = 0; i < 13; i++) {
      const a = k.random(0, circle);
      const r = k.random(0.14, 0.35);
      k.ball(i % 3 ? 'stone' : 'sand', [r, r * 0.72, r], [Math.cos(a) * 5, -0.59, Math.sin(a) * 5], { detail: 0 });
    }
    k.group({ turn: front }, () => {
      const side = k.pick(pair);
      palm(k, side * 3.18, -1.38, k.random(0.82, 1.06), -side * 0.26);
      bushes(k, side * 3.28, -0.7, 1.15);
      bushes(k, -side * 3.45, -0.53, 0.94);
      bushes(k, -side * 2.77, -2.45, 1.35);
      for (const x of pair) {
        for (let i = 0; i < 5; i++) {
          const at = [x * k.random(2, 3.25), 0.05, k.random(1.4, 2.5)];
          k.ball(k.pick(['wall', 'flower.0', 'flower.1']), 0.12, at, { detail: 0 });
        }
      }
    });
  }

  function bridge(k, { length }) {
    const end = length + 0.72;
    for (let i = 0; i < 9; i++) {
      k.box('wood', [1.55, 0.19, (end + 0.7) / 9 - 0.028], [0, -0.06, (end + 0.7) * (i + 0.5) / 9 - 0.7], { shade: 0.93 + (i % 3) * 0.05 });
    }
    for (const x of [-0.72, 0.72]) {
      for (const z of [-0.52, end - 0.18]) {
        k.post('trunk', [0.14, 1.34], [x, -0.77, z]);
        k.post('wall', [0.15, 0.12], [x, 0.42, z]);
        k.ball('light', 0.14, [x, 0.62, z], { lit: true });
        k.bar('rope', [x, 0.4, z], [x, 0.25, length / 2], 0.065);
      }
    }
    k.light('light', 2.8, [0, 0.8, length / 2], { day: 0, strength: 0.85 });
  }

  function parasol(k) {
    k.post('wall', [0.055, 1.45]);
    for (let i = 0; i < 10; i++) {
      k.group({ at: [0, 1.6, 0], turn: i * circle / 10 }, () => {
        k.slab(i % 2 ? 'wall' : 'roof', [[0, 0], [-0.32, 1.08], [0.32, 1.08]], 0.07, [0, 0, 0], { tilt: 0.46 });
      });
    }
    k.ball('light', 0.1, [0, 1.68, 0], { lit: true });
  }

  function wild(k, { room }) {
    if (room < 1.6) {
      if (k.chance(0.86)) return;
      k.ball('rock', [0.38, 0.38, 0.46], [0, -0.82, 0], { detail: 0 });
      k.ball('stone', 0.21, [0.36, -0.8, 0.32], { detail: 0 });
      return;
    }
    surf(k, 2.03);
    k.spun('sand', [[2.08, -0.96], [1.89, -0.64], [1.36, -0.52]], [0, 0, 0], { sides: 12 });
    k.group({ at: [0, -0.52, 0] }, () => {
      if (k.chance(0.65)) {
        palm(k, -0.25, 0, 0.94, 0.36);
        bushes(k, 0.24, 0.12, 0.74);
      } else {
        parasol(k);
        k.box('wall', [0.7, 0.045, 1.6], [0.76, 0, 0.2], { turn: -0.25 });
      }
    });
  }

  // A round part facing out of the screen, for drum heads and speaker cones.
  function disc(k, color, radius, at, depth = 0.08, look = {}) {
    k.post(color, [radius, depth], at, { ...round, tilt: turn, ...look });
  }

  function speaker(k, radius, color) {
    disc(k, 'ink', radius, [0, 0, 0]);
    disc(k, color, radius * 0.88, [0, 0, 0.07], 0.07, { lit: color });
    disc(k, 'groove', radius * 0.78, [0, 0, 0.13]);
    k.ball('ink', [radius * 0.48, radius * 0.48, radius * 0.25], [0, 0, 0.2], smooth);
  }

  function vinyl(k) {
    k.post('ink', [0.91, 0.13], [0, 0, 0], round);
    for (const r of [0.5, 0.68, 0.79]) k.ring('groove', [r, 0.038], [0, 0.13, 0], round);
    k.post('drums', [0.36, 0.14], [0, 0, 0], round);
    k.post('wall', [0.093, 0.2], [0, 0, 0]);
    k.box('steel', [0.12, 0.024, 0.34], [0, 0.13, -0.66]);
  }

  function tentacle(k, side) {
    for (let i = 0; i < 15; i++) {
      const a = i / 14 * 2.5;
      const x = (1.24 + 1.59 * Math.sin(a)) * side;
      const y = 0.91 - Math.sin(a * 1.71) * 0.71;
      k.ball('squid', 0.46 - i * 0.016, [x, y, 0], { smooth: true });
      if (i % 2) k.ball('blush', 0.115, [x, y, 0.42 - i * 0.016]);
    }
  }

  function dj(k) {
    k.group({ turn: front }, () => {
      k.post('wood', [3.83, 0.28], [0, 0.02, 0], round);
      k.post('wall', [3.68, 0.12], [0, 0.29, 0], round);
      k.post('keys', [3.49, 0.03], [0, 0.4, 0], round);
      for (const side of pair) {
        k.group({ at: [side * 2.88, 0.41, 0.13], turn: side * 0.3, tilt: -0.16 }, () => {
          k.box('ink', [1.38, 2.86, 1.36], [0, 0, 0], { round: 0.15 });
          k.box('groove', [1.28, 2.68, 0.1], [0, 0.1, 0.62], { round: 0.05 });
          for (const y of [0.82, 2.05]) k.moving({ at: [0, y, 0.66] }, (cone) => speaker(cone, 0.58, 'brass'), (part) => {
            part.scale.setScalar(1 + band.pulse * 0.2);
          });
          k.box('brass', [1.12, 0.085, 0.76], [0, 2.85, 0], { lit: true });
        });
        k.moving({ at: [0, 0.98, 1.04] }, (arm) => tentacle(arm, side), (part, t) => {
          part.rotation.z = side * (0.08 * Math.sin(t * 2) + band.pulse * 0.15 + band.lift * 0.34);
        });
      }
      k.ball('squid', [1.57, 1.16, 1.48], [0, 1.38, -0.4], smooth);
      k.moving({ at: [0, 3.27, -0.82] }, (head) => {
        head.ball('squid', [1.84, 1.71, 1.66], [0, 0, 0], { detail: 3, smooth: true });
        head.group({ tilt: -0.52 }, () => {
          for (const side of pair) {
            head.ball('ink', [0.19, 0.28, 0.1], [side * 0.69, 0.02, 1.55], smooth);
            head.ball('wall', 0.057, [side * 0.69 - 0.04, 0.13, 1.64], { glow: 1 });
            head.ball('blush', [0.22, 0.13, 0.07], [side * 1, -0.3, 1.38], smooth);
            head.ball('ink', [0.43, 0.84, 0.8], [side * 1.78, 0.12, 0], smooth);
            head.ball('brass', [0.32, 0.69, 0.69], [side * 2.01, 0.14, 0.03], smooth);
            head.ball('groove', [0.23, 0.48, 0.49], [side * 2.16, 0.14, 0.18], smooth);
          }
          for (let i = 0; i < 14; i++) {
            const at = (n) => [1.9 * Math.cos(n * Math.PI / 14), 0.14 + 1.82 * Math.sin(n * Math.PI / 14), -0.1];
            head.bar('ink', at(i), at(i + 1), 0.29, { sides: 8 });
          }
          head.slab('ink', [[-0.32, -0.12], [0.32, -0.12], [0.28, -0.31], [0.16, -0.45], [0, -0.49], [-0.16, -0.45], [-0.28, -0.31]], 0.06, [0, 0, 1.69], { tilt: -turn });
          head.ball('tongue', [0.17, 0.08, 0.04], [0, -0.37, 1.7], smooth);
          head.ball('shine', [0.29, 0.15, 0.09], [-0.62, 0.99, 1.23], { ...smooth, lean: 0.45, tilt: -0.48 });
          head.ball('shine', 0.092, [-0.22, 1.14, 1.24]);
        });
      }, (head, t) => {
        head.rotation.z = 0.067 * Math.sin(t * 1.35) + 0.13 * Math.sin(band.beat * Math.PI);
        head.position.y = 0.06 * Math.sin(t * 1.73) + band.pulse * 0.33 + band.lift * 0.45;
      });
      k.group({ at: [0, 0.4, 1.65], tilt: 0.14 }, () => {
        k.box('ink', [5.12, 0.83, 2.28], [0, 0, 0], { round: 0.14 });
        k.box('brass', [5.2, 0.34, 2.34], [0, 0.57, 0], { round: 0.1 });
        for (const side of pair) {
          k.moving({ at: [side * 1.43, 0.9, 0] }, vinyl, (record) => { record.rotation.y = -band.beat; });
          for (let i = 0; i < 3; i++) k.post(i === 2 ? 'drums' : 'ink', [0.11, 0.16], [side * 0.19, 0.9, i * 0.48 - 0.48]);
          k.ball('squid', [0.51, 0.31, 0.51], [side * 1.11, 1.28, -0.7], smooth);
        }
        for (let i = 0; i < 15; i++) k.box('crew.' + i % 6, [0.2, 0.21 + i % 3 * 0.065, 0.05], [(i - 7) * 0.29, 0.14, 1.14], { glow: 0.86 });
      });
      k.light('light', 6.8, [0, 3, 1.8], { strength: 1.18, day: 0.12 });
      for (const side of pair) {
        k.moving({ at: [side * 2.75, 3.14, -0.48] }, (spot) => {
          spot.ray(side > 0 ? 'keys' : 'bells', [14, 4], [0, 0, 0], { day: 0, tilt: 0.31, strength: 1.4 });
        }, (spot, t) => { spot.rotation.y = side * (2.3 + Math.sin(t * 0.62) * 1.02); });
      }
    });
  }

  function drums(k, channel) {
    k.group({ at: [0, 1.48, 0.68], tilt: -0.42 }, () => {
      disc(k, 'drums', 1.48, [0, 0, -1.28], 1.68);
      for (const z of [-1.3, 0.36]) disc(k, 'ink', 1.51, [0, 0, z], 0.14);
      disc(k, 'wall', 1.34, [0, 0, 0.47]);
      for (let i = 0; i < 10; i++) {
        const a = i * circle / 10;
        k.bar('steel', [Math.sin(a) * 1.48, Math.cos(a) * 1.48, -1.28], [Math.sin(a) * 1.48, Math.cos(a) * 1.48, 0.39], 0.085);
      }
      for (let i = 0; i < 5; i++) k.group({ lean: i * circle / 5 }, () => {
        k.slab('drums', [[0, 0], [-0.26, 0.358], [0, 0.98], [0.26, 0.358]], 0.05, [0, 0, 0.63], { tilt: -turn });
      });
    });
    for (const side of pair) {
      k.post('steel', [0.071, 3], [side * 2.1, 0, -0.5]);
      for (const [x, y, z] of [[0.82, 1.98, -0.79], [2.02, 0.86, 0.33]]) {
        k.post('drums', [0.78, 0.92], [side * x, y, z], round);
        for (const up of [0, 0.81]) k.post('ink', [0.81, 0.12], [side * x, y + up, z], round);
        k.post('wall', [0.73, 0.07], [side * x, y + 0.92, z], round);
      }
      k.moving({ at: [side * 2.27, 3.02, -0.58] }, (cymbal) => {
        cymbal.spun('brass', [[1.04, -0.07], [1.04, 0], [0.34, 0.14], [0.18, 0.29]], [0, 0, 0], round);
        cymbal.post('ink', [0.09, 0.39]);
      }, (cymbal) => { cymbal.rotation.z = side * (0.18 - channel.hit * 0.44); });
      k.moving({ at: [1.83 * side, 3.91, -1.06] }, (stick) => {
        stick.bar('wood', [0, 0, 0], [-1.36 * side, -0.32, 0.28], 0.16, { sides: 8 });
        stick.ball('honey', 0.17, [-1.36 * side, -0.32, 0.28]);
      }, (stick) => { stick.rotation.z = side * (channel.hit * 0.74 - 0.18); });
    }
  }

  function bass(k, channel) {
    k.group({ at: [-0.69, 0, -0.48], tilt: -0.2 }, () => {
      k.box('bass', [3.59, 4.02, 1.97], [0, 0, 0], { round: 0.28 });
      k.box('ink', [3.21, 3.64, 0.28], [0, 0.17, 0.88], { round: 0.12 });
      k.box('groove', [1.38, 0.32, 0.39], [0, 4, 0], { round: 0.1 });
      k.box('wall', [2.83, 0.61, 0.13], [0, 3, 1.01]);
      for (let i = 0; i < 5; i++) disc(k, i ? 'ink' : 'drums', 0.19, [(i - 2) * 0.52, 3.31, 1.11]);
      k.moving({ at: [0, 1.69, 1.07] }, (woofer) => speaker(woofer, 1.29, 'bass'), (woofer) => {
        woofer.scale.setScalar(1 + 0.18 * channel.hit);
        woofer.position.z = channel.hit * 0.42;
      });
    });
    k.group({ at: [1.17, 1.15, 1.03], tilt: -0.3, lean: -0.37 }, () => {
      for (const [y, r] of [[0, 1.04], [0.92, 0.78]]) k.ball('bass', [r, r, 0.35], [0, y, 0], smooth);
      k.ball('wall', [0.51, 0.72, 0.18], [0.15, 0.44, 0.24], smooth);
      k.box('trunk', [0.45, 3.52, 0.18], [0, 0.68, 0.29]);
      k.box('bass', [0.57, 1.03, 0.36], [0, 3.83, 0.3], { round: 0.12 });
      for (let i = 0; i < 4; i++) {
        k.ball('wall', 0.14, [i % 2 ? 0.35 : -0.35, 4.06 + i * 0.21, 0.33]);
        k.box('sand', [0.03, 4.78, 0.03], [(i - 1.5) * 0.09, -0.29, 0.48]);
      }
      for (const y of [-0.38, 0.21, 0.61]) k.box('ink', [0.69, 0.18, 0.12], [0, y, 0.39]);
    });
  }

  function keys(k, channel) {
    k.box('keys', [5.37, 3.16, 1.8], [0, 0, -0.58], { round: 0.26 });
    k.box('plum', [5.5, 0.25, 2.02], [0, 3.02, -0.58], { round: 0.1 });
    k.box('keys', [5.69, 0.36, 2.2], [0, 3.23, -0.65], { round: 0.13 });
    k.box('ink', [4.6, 0.99, 0.22], [0, 1.84, 0.31], { round: 0.07 });
    for (let i = 0; i < 13; i++) {
      const size = 0.17 + 0.5 * Math.abs(Math.sin(i * 4));
      k.box(`crew.${i % 6}`, [0.21, size, 0.06], [(i - 6) * 0.33, 1.98, 0.45], { lit: `crew.${i % 6}` });
    }
    for (const x of pair) k.box('keys', [0.46, 1.75, 1.65], [x * 2.41, 0, 0.92], { round: 0.14 });
    k.box('plum', [4.63, 0.25, 1.58], [0, 0.86, 1.02], { round: 0.12 });
    for (let i = 0; i < 11; i++) {
      k.moving({ at: [(i - 5) * 0.39, 1.24, 0.28] }, (key) => {
        key.box('wall', [0.365, 0.32, 1.55], [0, 0, 0.75], { round: 0.04 });
        if (![2, 6, 9, 10].includes(i)) key.box('ink', [0.21, 0.2, 0.86], [0.19, 0.3, 0.46], { round: 0.045 });
      }, (key) => { key.rotation.x = 0.1 + (i % 3 === channel.note % 3 ? channel.hit * 0.28 : 0); });
    }
    for (let i = 0; i < 3; i++) {
      const h = 1.56 - i * 0.4;
      k.post('brass', [0.26, h], [i * 0.68 - 1.61, 3.5, -0.81], { sides: 12 });
      k.post('wall', [0.32, 0.22], [i * 0.68 - 1.61, 3.5 + h, -0.81], { sides: 12, lit: true });
    }
  }

  function brass(k, channel) {
    k.box('trunk', [3.97, 1.73, 3.12], [0, 0, 0], { round: 0.16 });
    k.box('honey', [3.73, 1.08, 0.18], [0, 0.32, 1.52], { round: 0.09 });
    for (let i = 0; i < 12; i++) k.box('trunk', [0.14, 0.77, 0.07], [(i - 5.5) * 0.27, 0.46, 1.62]);
    k.box('brass', [4.24, 0.25, 3.36], [0, 1.52, 0], { round: 0.1 });
    k.moving({ at: [0.63, 1.76, 0.14], scale: 1.33 }, vinyl, (record) => { record.rotation.y = -band.beat; });
    k.post('brass', [0.29, 1.72], [-1.42, 1.71, -0.77], round);
    k.bar('brass', [-1.42, 3.39, -0.77], [-0.4, 3.65, -0.91], 0.49, { sides: 10 });
    k.moving({ at: [-0.42, 3.64, -0.92], turn: 0.86, tilt: 0.93 }, (horn) => {
      horn.spun('brass', [[0.23, -0.35], [0.37, 0.39], [0.71, 1], [1.57, 1.77], [2, 1.96], [2, 2.1], [1.75, 2.1], [1.28, 1.76], [0.58, 1.07], [0.24, 0.52]], [0, 0, 0], { sides: 14 });
      horn.post('trunk', [0.27, 0.16], [0, 0.51, 0]);
      horn.ring('lemon', [1.93, 0.27], [0, 2.02, 0], { sides: 14, lit: 'light' });
    }, (horn) => { horn.scale.setScalar(1 + 0.16 * channel.hit); });
  }

  function bells(k, channel) {
    for (const side of pair) {
      k.box('bells', [0.59, 3.98, 0.92], [side * 2.26, 0, 0], { round: 0.16 });
      k.box('wall', [0.82, 0.51, 1.1], [side * 2.26, 0, 0], { round: 0.07 });
      k.moving({ at: [side * 1.03, 3.78, 0] }, (bell) => {
        bell.post('ink', [0.1, 0.79], [0, -0.74, 0]);
        bell.spun('brass', [[1.02, -2.37], [1, -2.2], [0.78, -1.85], [0.72, -1.06], [0.6, -0.81], [0.31, -0.63]], [0, 0, 0], round);
        bell.ring('lemon', [0.84, 0.14], [0, -2, 0], { lit: true });
        bell.ball('honey', 0.34, [0, -2.48, 0]);
      }, (bell, t) => { bell.rotation.z = side * (0.1 + (channel.note % 2 ? 0.46 : -0.31) * channel.hit + 0.045 * Math.sin(t)); });
    }
    k.box('wall', [5.39, 0.38, 1.32], [0, 3.74, 0], { round: 0.13 });
    k.hip('bells', [6.21, 1.19, 2.46], [0, 4.06, 0], { ridge: 0.68 });
    for (const side of pair) k.ball('light', 0.23, [side * 2.12, 5.26, 0], { lit: true });
    k.box('bells', [5.01, 0.46, 1.19], [0, 0.22, 0], { round: 0.15 });
  }

  function shaker(k, channel) {
    for (const side of pair) {
      k.moving({ at: [side * 0.36, 0.3, 0], lean: -side * 0.38, scale: side < 0 ? 1.12 : 0.94 }, (rattle) => {
        rattle.post('trunk', [0.26, 2.22, 0.19], [0, 0, 0], { sides: 10 });
        rattle.post('brass', [0.31, 0.36], [0, 1.31, 0]);
        rattle.ball('shaker', [1.17, 1.56, 1.17], [0, 3.1, 0], smooth);
        rattle.post('wall', [1.16, 0.79], [0, 2.69, 0], round);
        rattle.post('brass', [1.2, 0.47], [0, 2.85, 0], round);
        for (let i = 0; i < 12; i++) rattle.group({ turn: i * circle / 12 }, () => {
          rattle.box('drums', [0.29, 0.29, 0.06], [0, 2.89, 1.2], { lean: Math.PI / 4 });
        });
        rattle.ball('wall', [0.16, 0.31, 0.11], [-0.4, 3.93, 0.88], { ...smooth, tilt: -0.5 });
      }, (rattle) => { rattle.rotation.z = (channel.note % 2 ? 1 : -1) * channel.hit * 0.23; });
    }
    k.post('shaker', [1.4, 0.52, 1.65], [0, 0, 0], { sides: 14 });
    k.post('wall', [1.69, 0.16], [0, 0.5, 0], { sides: 14 });
  }

  const instruments = { bass, keys, bells, brass, drums, shaker };
  const angles = { bass: 0.28, keys: -0.32, bells: -0.27, brass: -0.22, drums: 0.16, shaker: 0.19 };

  function hall(k, { name, level }) {
    const channel = band.channels[name];
    const color = channel.id;
    // The hall is naturally a little behind the centre of its plot.
    k.group({ turn: front }, () => {
      k.shade([7.1, 6.8], [0, 0.04, 0.46], 0.6);
      k.post('wall', [3.06, 0.25], [0, 0.02, 0.39], round);
      k.post(color, [3.1, 0.2], [0, 0.23, 0.39], { ...round, lit: color });
      k.post('sand', [2.99, 0.07], [0, 0.42, 0.39], round);
      k.moving({ at: [0, 0.47, 0.4], turn: angles[color] }, (instrument) => instruments[color](instrument, channel), (part) => {
        const jump = channel.hit;
        const size = (channel.on ? 1 : 0.68) + jump * 0.07;
        part.scale.set(size, size + jump * 0.06, size);
        part.position.y = jump * 0.23;
      });
      for (let i = 0; i < level; i++) {
        const a = (i - (level - 1) / 2) * 0.25;
        k.ball('light', 0.12, [Math.sin(a) * 3.05, 0.29, 0.39 + Math.cos(a) * 3.05], { lit: true });
      }
    });
  }

  function bunting(k, { name }) {
    const { id } = band.channels[name];
    k.light('light', 5.8, [1.6, 3.5, 1.6], { day: 0.04, strength: 0.79 });
    k.group({ turn: front }, () => {
      for (const side of pair) {
        k.post('trunk', [0.078, 1.87], [side * 3.04, 0, 2.16]);
        k.ball(id, 0.32, [side * 3.04, 1.96, 2.16], { lit: id });
        k.light(id, 4.8, [side * 3.04, 1.96, 2.16], { day: 0, strength: 1.5, halo: 1.51 });
      }
    });
  }

  function worker(k) {
    k.ball('crew', [0.32, 0.33, 0.28], [0, 0.38, 0], { smooth: true });
    k.ball('wall', [0.4, 0.34, 0.36], [0, 0.78, 0], { smooth: true });
    for (const side of pair) {
      k.ball('crew', 0.15, [side * 0.25, 1.05, 0]);
      k.ball('ink', 0.055, [side * 0.14, 0.89, 0.32]);
      k.ball('ink', [0.11, 0.108, 0.17], [side * 0.14, 0.1, 0.05], { detail: 0 });
    }
  }

  function roamer(k, { index }) {
    // A little duck ferry.
    k.group({ at: [0, -0.88, 0] }, () => {
      k.ball('brass', [0.73, 0.58, 1.07], [0, 0.17, 0], smooth);
      k.ball('brass', 0.61, [0, 0.85, 0.44], smooth);
      k.ball('drums', [0.37, 0.16, 0.41], [0, 0.76, 1.03]);
      for (const side of pair) {
        k.ball('ink', 0.078, [side * 0.38, 1.02, 0.89]);
        k.ball('lemon', [0.2, 0.26, 0.52], [side * 0.61, 0.35, -0.12]);
      }
      k.post(`crew.${index % 6}`, [0.4, 0.21, 0.26], [0, 1.34, 0.44], { sides: 12 });
      for (const z of [-1.2, -1.85, -2.35]) k.ball('foam', [-z * 0.17, 0.055, 0.14], [0, 0.04, z]);
    });
  }

  return Townlet.defineWorld({
    id: 'beat-bay', shape: 'round', around: 'space', air: { day: 'none', night: 'fireflies' },
    look: { haze: 0.42, clouds: 0.48, edges: { color: 'ink', strength: 0.07, width: 0.88 } },
    light: { from: [-0.24, 0.94, 0.53], sun: 1.07, sky: 1.09 },
    day: {
      ground: '#8ddf59', turf: '#34af71', meadow: '#b0eb65', sand: '#ffdc86', honey: '#e59642',
      stone: '#ffd799', rock: '#71c3bc', trunk: '#985129', wood: '#f2a651', rope: '#ffe3a0', coconut: '#cf6e27',
      leaf: ['#37c351', '#0bac71', '#80d92c'], flower: ['#ff5781', '#fff1b2', '#ffad27'],
      shallow: '#6ff1da', water: '#14c4d5', deep: '#0b97cf', foam: '#d7ffff', haze: '#67ddeb', sky: '#daf0ff',
      ink: '#14254d', panel: '#fffaf0', groove: '#384570', steel: '#a8c5d1', light: '#ffe793', wall: '#fff6df', plum: '#ad3262',
      squid: '#ff6b37', blush: '#ff3971', tongue: '#ff797b', shine: '#ffc074', lemon: '#fff086',
      drums: '#ff473a', bass: '#965cf7', keys: '#ff669f', shaker: '#16cc95', brass: '#ffb718', bells: '#228fff',
      crew: ['#ff5a81', '#ffb32b', '#64e6b1', '#9668ff', '#41ccff', '#ff7257'],
    },
    night: {
      ground: '#227678', turf: '#1f4166', meadow: '#448695', sand: '#84618c', honey: '#503b73',
      shallow: '#205eaf', water: '#132b71', deep: '#111948', foam: '#61deff', haze: '#1e2873',
      leaf: ['#106780', '#095469', '#3d987f'], wood: '#964f60', trunk: '#632d5b', stone: '#b2798e',
      ink: '#0e123c', panel: '#edeaff', groove: '#2c2b68', wall: '#c6cbff', squid: '#ed5f68', blush: '#ff3971',
      drums: '#fa4351', bass: '#aa63ff', keys: '#f44bab', shaker: '#11e6b5', brass: '#ffa231', bells: '#329af7',
      sun: '#ffc8ef', sky: '#94acff', light: '#ffdf8b',
    },
    rules: {
      live: { like: 'ready', shows: ['hall', 'bunting'], level: 1 },
      muted: { like: 'planning', shows: ['hall'], crew: 'rest' },
    },
    parts: {
      ground(k, { wild }) { if (!wild) island(k); },
      landmark(k) { island(k); dj(k); },
      bridge, wild, hall, worker, bunting, roamer,
      home() {}, keepsake() {},
    },
  });
}
