const keycaps = {
  honey: '#ffda54', petal: '#ff92ba', lilac: '#c5a4ff', melon: '#ffa46a', skyblue: '#80dcff', mint: '#79f2c4',
};
const colors = Object.keys(keycaps);

// An island belongs to a position in the message. Two identical tokens still get two islands.
function keyAt(index) {
  return { id: `key-${index}`, state: colors[index % colors.length] };
}

function tokenPond(typing = () => false) {
  const front = Math.PI / 4;
  const circle = Math.PI * 2;
  const pair = [-1, 1];
  const smooth = { detail: 2, smooth: true };
  const round = { sides: 32 };

  function ripples(k, radius) {
    k.post('shallows', [radius + 0.55, 0.02], [0, -0.84, 0], { ...round, clear: 0.65 });
    k.ring('foam', [radius + 0.12, 0.08], [0, -0.78, 0], { ...round, clear: 0.38 });
    for (let i = 0; i < radius * 3; i++) {
      const a = k.random(0, circle), r = radius + k.random(0.4, 1.2);
      k.ball('foam', [k.random(0.13, 0.49), 0.02, 0.07], [r * Math.cos(a), -0.77, r * Math.sin(a)], { turn: front, clear: 0.26 });
    }
  }

  function flower(k, at, scale) {
    k.group({ at, scale }, () => {
      for (let i = 0; i < 10; i++) k.group({ turn: i * circle / 10 }, () => {
        const inner = i % 2;
        k.ball(inner ? 'pink' : 'petal', [0.35, 0.2, 0.56], [0, inner ? 0.45 : 0.23, inner ? 0.42 : 0.59], { tilt: inner ? -0.83 : -0.33, ...smooth });
      });
      k.ball('honey', [0.4, 0.38, 0.4], [0, 0.52, 0], smooth);
    });
  }

  // Two half leaves leave a notch at the front of a lily pad.
  function lily(k, radius, top) {
    const height = top + 0.87;
    for (const side of pair) {
      const edge = [[0, 0]];
      for (let i = 0; i <= 16; i++) {
        const a = side * (0.19 + i * (Math.PI - 0.19) / 16);
        edge.push([Math.sin(a) * radius, Math.cos(a) * radius]);
      }
      k.slab('leaf', side > 0 ? edge.reverse() : edge, height, [0, -0.87, 0]);
    }
    for (let i = 0; i < 7; i++) k.group({ turn: i * circle / 7 + 0.46 }, () => {
      k.ball('vein', [radius * 0.023, 0.016, radius * 0.38], [0, top, radius * 0.47]);
    });
  }

  function wild(k, { room }) {
    if (room < 2) {
      if (k.chance(0.15)) {
        for (const size of [0.14, 0.09]) {
          k.ring('foam', [size, 0.034], [k.random(-0.37, 0.37), -0.81, k.random(-0.37, 0.37)], { clear: 0.4 });
        }
      }
      return;
    }
    const r = k.random(1.1, 2.12);
    lily(k, r, -0.66);
    if (k.chance(0.56)) flower(k, [0.06, -0.65, -0.11], r * 0.64);
    k.group({ at: [r + 0.71, 0, -0.72], turn: 2.1 }, () => lily(k, r * 0.39, -0.72));
  }

  function island(k, { wild }) {
    if (wild) return;
    ripples(k, 4.64);
    k.post('sand', [4.68, 0.62, 4.31], [0, -0.87, 0], round);
    k.post('turf', [4.34, 0.38, 4.24], [0, -0.42, 0], round);
    k.post('ground', [4.27, 0.14, 4.17], [0, -0.14, 0], round);
    k.group({ turn: front }, () => {
      for (const side of pair) {
        const z = k.random(-1.24, 0.35);
        for (let i = 0; i < 4; i++) {
          const h = k.random(0.46, 1.2);
          k.ball(i % 2 ? 'leaf' : 'lime', [0.3, h, 0.33], [side * 3.45, 0.21, z + 0.53 * i], { lean: -side * 0.42 });
        }
        for (let i = 0; i < 3; i++) {
          const x = side * k.random(1.38, 2.67);
          k.ball(i ? 'stone' : 'sand', k.random(0.14, 0.32), [x, 0.03, Math.sqrt(14 - x * x)], { detail: 0 });
        }
      }
      flower(k, [k.pick(pair) * 3.31, 0.12, 1.53], 0.6);
    });
  }

  function hall(k, { state }) {
    k.group({ turn: front }, () => {
      k.box('ink', [6.34, 0.48, 4.61], [0, 0, 1.13], { round: 0.23 });
      k.box(state, [6.13, 1.52, 4.37], [0, 0.28, 1.13], { round: 0.42, shade: 0.74 });
      k.box(state, [5.98, 0.93, 4.22], [0, 1.13, 1.13], { round: 0.45 });
      k.box('cream', [3.73, 0.05, 0.09], [0, 2.03, -0.58], { clear: 0.36 });
    });
  }

  function keyboard(k) {
    k.group({ at: [0, 0.22, 2.47], tilt: 0.19 }, () => {
      k.box('ink', [5.13, 0.5, 2.15], [0, 0, 0], { round: 0.23 });
      k.box('cream', [5.08, 0.3, 2.1], [0, 0.32, 0], { round: 0.14 });
      k.box('groove', [4.76, 0.12, 1.77], [0, 0.56, 0], { round: 0.06 });
      for (let row = 0; row < 3; row++) {
        for (let i = -4; i <= 4; i++) {
          if (row === 2 && Math.abs(i) === 1) continue;
          const space = row === 2 && i === 0;
          const color = space ? 'honey' : Math.abs(i) === 4 ? colors[row * 2 + (i > 0)] : 'cream';
          k.box(color, [space ? 1.46 : 0.45, 0.29, 0.47], [i * 0.51, 0.66, (row - 1) * 0.54], { round: 0.082 });
        }
      }
    });
  }

  function face(k) {
    k.ball('frog', [2.78, 1.72, 1.82], [0, 0, 0], { ...smooth, detail: 4 });
    k.ball('belly', [2.29, 0.94, 1.51], [0, -0.76, 0.37], smooth);
    for (const side of pair) {
      const x = side * 1.62;
      k.ball('frog', [1.11, 1.2, 1.06], [x, 1.05, 0.54], smooth);
      k.ball('cream', [0.84, 0.92, 0.64], [x, 1.12, 1.11], smooth);
      k.ball('ink', [0.54, 0.63, 0.39], [x * 0.96, 1.11, 1.52], smooth);
      k.ball('white', 0.18, [x * 0.96 - 0.16, 1.36, 1.84], { glow: 1 });
      k.ball('white', 0.075, [x * 0.96 + 0.15, 1, 1.89], { glow: 1 });
      k.ball('blush', [0.42, 0.21, 0.14], [x * 1.08, -0.16, 1.39], { turn: side * 0.52, glow: 0.46, ...smooth });
      k.ball('turf', [0.085, 0.105, 0.08], [side * 0.32, 0.29, 1.8]);
    }
    k.ball('ink', [0.54, 0.39, 0.16], [0, -0.37, 1.81], smooth);
    k.ball('blush', [0.32, 0.16, 0.09], [0, -0.54, 1.91], smooth);
    flower(k, [-2.36, 1.64, 0.74], 0.76);
  }

  function landmark(k) {
    ripples(k, 5.04);
    k.group({ turn: front + 0.72 }, () => lily(k, 4.9, 0));
    k.group({ turn: front }, () => {
      flower(k, [-3.68, 0, 1.44], 1.02);
      flower(k, [3.45, 0, -1.28], 1.19);
      k.ball('frog', [2.25, 1.89, 1.88], [0, 1.66, -0.33], smooth);
      k.ball('belly', [1.87, 1.56, 1.3], [0, 1.48, 0.55], smooth);
      keyboard(k);
      for (const side of pair) {
        k.ball('frog', [1.04, 0.85, 1.45], [side * 2.01, 0.68, 0.1], { turn: -side * 0.28, ...smooth });
        k.moving({ at: [side * 1.78, 1.71, 0.87] }, (arm) => {
          arm.ball('frog', [0.51, 0.52, 1], [0, -0.21, 0.49], { tilt: 0.39, ...smooth });
          for (let i = -1; i <= 1; i++) arm.ball('lime', [0.2, 0.23, 0.45], [i * 0.29, -0.42, 1.34], smooth);
        }, (arm, t) => {
          const tap = typing() ? Math.sin(t * 18) * 0.2 : Math.sin(t * 2.5) * 0.06;
          arm.rotation.x = -0.08 + side * tap;
        });
      }
      k.moving({ at: [0, 3.22, -0.76], tilt: -0.51 }, face, (head, t) => {
        head.rotation.y = Math.sin(t * 1.32) * 0.09;
        head.position.y = Math.sin(t * 2.5) * 0.11;
      });
    });
  }

  function koi(k) {
    k.ball('cream', [0.55, 0.42, 1.28], [0, 0, 0], smooth);
    k.ball('carp', [0.47, 0.26, 0.52], [0, 0.27, 0.41], smooth);
    k.ball('carp', [0.36, 0.27, 0.45], [-0.16, 0.17, -0.55], smooth);
    for (const side of pair) {
      k.ball('ink', 0.087, [side * 0.32, 0.2, 0.82]);
      k.ball('melon', [0.24, 0.11, 0.55], [side * 0.56, 0.09, -0.23], { turn: -side * 0.6 });
    }
    k.moving({ at: [0, 0, -1] }, (tail) => {
      for (const side of pair) tail.ball('carp', [0.24, 0.17, 0.67], [side * 0.23, 0.06, -0.43], { turn: -side * 0.54 });
    }, (tail, t) => { tail.rotation.y = Math.sin(t * 5) * 0.57; });
  }

  return Townlet.defineWorld({
    id: 'token-keys', shape: 'round', around: 'space', air: 'none',
    light: { from: [-0.36, 0.98, 0.62], sun: 1.1, sky: 1.12 },
    look: { haze: 0.34, edges: { color: 'ink', strength: 0.08, width: 0.8 } },
    day: {
      ...keycaps, water: '#34d8c9', deep: '#0595aa', shallows: '#adffe7', foam: '#d0fff3', haze: '#55d5d1', sky: '#e2fffd',
      ground: '#b0e95d', turf: '#13a464', stone: '#fff7b0', sand: '#ffc269', leaf: '#42cc63', vein: '#8ee259',
      frog: '#87de37', lime: '#b1ed47', belly: '#fffbb0', blush: '#ff6a74', pink: '#ff5793', carp: '#ff662d',
      ink: '#132c42', groove: '#566487', cream: '#fff8e2', white: '#ffffff', panel: '#fff9e6',
    },
    rules: Object.fromEntries(colors.map((color) => [color, { like: 'planning', color, shows: ['hall'] }])),
    parts: { ground: island, hall, wild, landmark, roamer: koi, bridge() {} },
  });
}
