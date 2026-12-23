// Each address is a Townlet hall. The post office sits on the middle plot,
// and a flag goes up on every planet that gets its mail.
function starPost() {
  const front = Math.PI / 4;
  const circle = 2 * Math.PI;
  const pair = [-1, 1];
  const smooth = { smooth: true, detail: 2 };
  const round = { sides: 32 };
  const radius = 2.93;

  function star(k, color, at, size) {
    k.group({ at, scale: size, tilt: Math.PI / 2 }, () => {
      for (let i = 0; i < 5; i++) {
        k.slab(color, [[-0.32, 0.14], [0, -1], [0.32, 0.14]], 0.21, [0, 0, 0], { turn: i * circle / 5, glow: 0.6 });
      }
    });
  }

  function eyes(k, apart, z, happy) {
    for (const side of pair) {
      const x = side * apart;
      if (happy) {
        for (const end of pair) k.ball('ink', [0.2, 0.085, 0.12], [x + end * 0.125, 0, z], { lean: -end * 0.6 });
      } else {
        k.ball('ink', [0.24, 0.38, 0.19], [x, 0, z], smooth);
        k.ball('snow', 0.083, [x - 0.065, 0.13, z + 0.16], { glow: 1 });
      }
      k.ball('blush', [0.38, 0.18, 0.105], [x + side * 0.5, -0.46, z - 0.31], { turn: side * 0.58, glow: 0.46, ...smooth });
    }
  }

  function smile(k, z, wide) {
    if (wide) {
      k.ball('ink', [0.36, 0.34, 0.135], [0, -0.36, z], smooth);
      k.ball('tongue', [0.22, 0.13, 0.11], [0, -0.48, z + 0.06], smooth);
    } else {
      for (let i = -4; i <= 4; i++) k.ball('ink', 0.084, [i * 0.076, -0.42 + i * i * 0.01, z]);
    }
  }

  // A spot on the globe, with the local up direction pointing out from it.
  function surface(k, longitude, latitude, draw) {
    k.group({ turn: longitude, tilt: Math.PI / 2 - latitude }, () => k.group({ at: [0, radius - 0.06, 0] }, draw));
  }

  function freckles(k, color) {
    for (let i = 0; i < 28; i++) {
      const angle = k.random(0.74, 1.78) * (i % 2 ? 1 : -1);
      const r = k.random(0.1, 0.36);
      surface(k, angle, k.random(-1.3, 1.2), () => k.ball(color, [r, 0.09, r * 0.76], [0, 0, 0]));
    }
  }

  function moss(k) {
    freckles(k, 'lime');
    for (const side of pair) {
      for (let i = 0; i < 6; i++) {
        const r = k.random(0.31, 0.68);
        surface(k, side * k.random(0.95, 2.1), k.random(0.35, 1.1), () => k.ball(i % 2 ? 'leaf' : 'lime', r));
      }
      surface(k, side * 1.45, 0.29, () => {
        for (let i = 0; i < 5; i++) {
          const a = circle * i / 5;
          k.ball('snow', 0.22, [Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0]);
        }
        k.ball('gold', 0.25, [0, 0, 0.14]);
      });
    }
    for (const [x, y, scale, lean] of [[-0.58, 2.27, 1, 0.21], [1, 2.18, 0.66, -0.31]]) {
      k.group({ at: [x, y, 0.39], scale, lean }, () => {
        k.post('vanilla', [0.57, 1.17, 0.42], [0, 0, 0], { sides: 14 });
        k.ball('snow', [1.17, 0.32, 1.17], [0, 1.19, 0], smooth);
        k.dome('red', [1.24, 1.12], [0, 1.19, 0], { sides: 20, detail: 6, smooth: true });
        for (let i = 0; i < 6; i++) k.group({ turn: i * circle / 6 }, () => {
          k.ball('snow', [0.18, 0.19, 0.093], [0, 1.56, 1.14], { tilt: -0.37 });
        });
        k.ball('snow', [0.29, 0.11, 0.29], [0, 2.18, 0.16]);
      });
    }
  }

  function frost(k) {
    freckles(k, 'ice');
    k.group({ lean: -0.2 }, () => {
      k.dome('hat', [2.78, 2.37], [0, 1.09, 0], { ...round, detail: 8 });
      k.ring('skyBlue', [2.17, 0.19], [0, 2.49, 0], round);
      k.ring('snow', [2.43, 0.14], [0, 2.13, 0], round);
      k.ring('blue', [2.71, 0.42], [0, 1.31, 0], round);
      for (let i = 0; i < 40; i++) k.group({ turn: i * circle / 40 }, () => {
        k.ball('blue', [0.28, 0.46, 0.24], [0, 1.31, 2.91], smooth);
      });
      k.ball('snow', 0.77, [0, 3.83, 0], smooth);
      for (let i = 0; i < 9; i++) {
        const a = circle * i / 9;
        k.ball('snow', 0.34, [Math.cos(a) * 0.54, 3.83 + Math.sin(a) * 0.54, 0]);
      }
    });
    k.ring('teal', [1.99, 0.32], [0, -2.15, 0], round);
    k.ring('aqua', [2.21, 0.22], [0, -1.9, 0], round);
    for (const side of pair) {
      k.group({ at: [-1.46, -2.01, 1.72], lean: -0.85 + side * 0.25 }, () => {
        k.box('teal', [0.65, 1.63, 0.28], [0, -1.62, 0], { round: 0.14 });
        k.box('aqua', [0.66, 0.18, 0.29], [0, -1.4, 0]);
      });
    }
  }

  function sugar(k) {
    freckles(k, 'berry');
    k.dome('vanilla', [2.89, 2.36], [0, 1, 0], { ...round, detail: 8, smooth: true });
    for (let i = 0; i < 16; i++) k.group({ turn: i * circle / 16 }, () => {
      k.ball('vanilla', [0.7, i % 2 ? 0.79 : 0.51, 0.64], [0, 1.21, 2.36], smooth);
    });
    for (let i = 0; i < 47; i++) {
      const a = k.random(0.45, 1.42);
      const color = k.pick(['red', 'blue', 'gold', 'moss', 'orbit']);
      k.group({ turn: i * 2.4 }, () => {
        k.ball(color, [0.21, 0.09, 0.09], [0, 1 + 2.36 * Math.cos(a), 2.91 * Math.sin(a)], { tilt: a, turn: a * 4 });
      });
    }
    k.ball('red', 0.87, [-0.15, 3.73, 0.19], smooth);
    k.ball('blush', [0.17, 0.24, 0.12], [-0.5, 3.89, 0.9], { lean: -0.54 });
    k.bar('leaf', [-0.14, 4.49, 0.12], [0.29, 5.32, 0], 0.14);
    k.ball('lime', [0.67, 0.27, 0.19], [0.75, 5.08, 0], { lean: 0.37 });
  }

  function dune(k) {
    for (const [a, h, r] of [[-1, 0.34, 0.47], [-1.32, -0.2, 0.29], [0.92, -0.47, 0.27], [0.71, -0.73, 0.43], [-0.45, -0.84, 0.28], [0.4, 0.59, 0.32], [1.15, 0.23, 0.54]]) {
      surface(k, a, h, () => {
        k.post('crater', [r, 0.16]);
        k.ring('gold', [r, 0.1], [0, 0.15, 0]);
      });
    }
    for (const [x, y, scale] of [[-1, 2.22, 1], [1.92, 1.71, 0.63]]) {
      k.group({ at: [x, y, 0], scale, lean: -x * 0.23 }, () => {
        k.post('leaf', [0.35, 2]);
        k.ball('leaf', 0.35, [0, 2, 0]);
        for (const side of pair) {
          const h = side > 0 ? 0.82 : 1.06;
          k.box('leaf', [0.71, 0.4, 0.42], [side * 0.45, h, 0], { round: 0.16 });
          k.post('leaf', [0.24, 0.62], [side * 0.68, h + 0.18, 0]);
          k.ball('leaf', 0.24, [side * 0.68, h + 0.8, 0]);
          k.ball('berry', [0.19, 0.32, 0.19], [side * 0.12, 2.48, 0], { lean: -side * 0.42 });
        }
      });
    }
  }

  function flare(k) {
    freckles(k, 'lava');
    k.group({ lean: 0.18 }, () => {
      k.post('ash', [2.58, 2.19, 1.14], [0, 1.65, 0], { sides: 12 });
      k.post('lava', [1.48, 0.63, 1.23], [0, 3.31, 0], { sides: 12 });
      k.ring('red', [1.19, 0.15], [0, 3.91, 0]);
      k.ball('gold', [1.12, 0.23, 1.12], [0, 3.93, 0], { glow: 1 });
      for (let i = 0; i < 10; i++) k.group({ turn: i * circle / 10 }, () => {
        k.ball('lava', [0.41, k.random(0.54, 1.2), 0.27], [0, 3.22, 1.48], { tilt: -0.57 });
      });
      k.fire([0, 3.84, 0], 1.52);
      for (let i = 0; i < 7; i++) {
        const x = k.random(-1.3, 1.3);
        k.moving({ at: [x, 4, 0] }, (c) => c.ball('gold', 0.15, [0, 0, 0], { glow: 1 }), (c, t) => {
          const f = t * 0.61 % 1;
          c.position.set(x * f, Math.sin(f * Math.PI) * 1.9, 0);
          c.scale.setScalar(1 - f);
        });
      }
    });
  }

  function orbit(k) {
    for (const [y, w, color] of [[1.46, 0.13, 'berry'], [1.94, 0.24, 'lilac'], [-1.88, 0.23, 'lilac'], [-2.19, 0.09, 'berry']]) {
      k.ring(color, [Math.sqrt(radius * radius - y * y) - 0.08, w], [0, y, 0], round);
    }
    k.group({ tilt: 0.39, lean: 0.3 }, () => {
      for (const [r, w, color] of [[3.59, 0.17, 'lava'], [3.98, 0.29, 'gold'], [4.31, 0.085, 'vanilla'], [4.69, 0.065, 'gold']]) {
        k.ring(color, [r, w], [0, 0, 0], { sides: 48, glow: 0.54 });
      }
      k.moving({}, (moon) => {
        moon.ball('gold', 0.48, [4.81, 0.45, 0], smooth);
        moon.ball('pink', 0.28, [-4.45, 0, -0.6], smooth);
      }, (moons, t) => { moons.rotation.y = t * 0.57; });
    });
    star(k, 'gold', [-0.48, 1.48, 2.54], 0.47);
  }

  const planets = { Moss: moss, Frost: frost, Sugar: sugar, Dune: dune, Flare: flare, Orbit: orbit };
  // Stagger the heights so the tallest hats clear the planets behind them.
  const centres = {
    Moss: [0.8, 2.49, 1.76], Frost: [1.13, 3.58, 0.47], Sugar: [2.61, 2.49, 0.9],
    Dune: [0.19, 4.07, 1.41], Flare: [1.94, 2.49, 2.46], Orbit: [1.15, 3.53, 0.45],
  };

  function hall(k, { name }) {
    k.moving({ at: centres[name], turn: front, tilt: -0.61 }, (p) => {
      p.ball(name.toLowerCase(), radius, [0, 0, 0], { detail: 4, smooth: true });
      planets[name](p);
      p.group({ tilt: name === 'Frost' ? 0.04 : -0.04, turn: ['Frost', 'Sugar', 'Orbit'].includes(name) ? -0.19 : 0.19 }, () => {
        eyes(p, 1.01, 2.74, name === 'Moss' || name === 'Sugar');
        smile(p, radius, ['Moss', 'Sugar', 'Flare'].includes(name));
      });
    }, (planet, t) => {
      planet.position.y = Math.sin(t * 1.7) * 0.13;
      planet.rotation.z = Math.sin(t * 0.81) * 0.064;
    });
  }

  function flag(k, { name }) {
    k.group({ at: centres[name], turn: front, tilt: -0.61, lean: -0.83 }, () => {
      k.post('vanilla', [0.075, 1.61], [0, 2.71, 0]);
      k.ball('gold', 0.17, [0, 4.31, 0]);
      k.flag('teal', [1.51, 0.94], [0, 4.25, 0]);
    });
  }

  function envelope(k) {
    k.box('snow', [2.1, 1.32, 0.35], [0, -0.66, 0], { round: 0.12 });
    for (const side of pair) {
      k.bar('steel', [side, 0.54, 0.18], [0, -0.17, 0.18], 0.085);
      k.bar('steel', [side, -0.55, 0.18], [side * 0.38, 0.09, 0.18], 0.07);
    }
    k.ball('red', [0.24, 0.24, 0.11], [0, -0.1, 0.2]);
  }

  // The chief postmaster in her little flying sorting office.
  function postmaster(k) {
    k.moving({ at: [0, 1.32, 0], turn: front, tilt: -0.32 }, (ship) => {
      ship.ball('blue', [3.45, 1.24, 3.45], [0, -0.21, 0], smooth);
      ship.ring('aqua', [2.46, 0.25], [0, -0.91, 0], { ...round, glow: 1 });
      ship.ring('gold', [3.4, 0.22], [0, -0.23, 0], round);
      ship.ball('red', [3.84, 0.82, 3.84], [0, 0.18, 0], smooth);
      ship.ring('snow', [3.03, 0.36], [0, 0.65, 0], round);
      ship.post('ink', [2.81, 0.42], [0, 0.57, 0], round);
      for (let i = 0; i < 14; i++) ship.group({ turn: i * circle / 14 }, () => {
        ship.ball('ink', [0.42, 0.35, 0.14], [0, 0.21, 3.75]);
        ship.ball('gold', [0.31, 0.24, 0.23], [0, 0.21, 3.81], { glow: 1, blink: 0.64 });
      });
      ship.ball('hat', [1.63, 1.49, 1.42], [0, 1.34, 0], smooth);
      ship.moving({ at: [0, 2.71, -0.14], tilt: -0.24 }, (head) => {
        for (const side of pair) {
          head.group({ at: [side * 1.37, 0.57, 0], lean: -side * 0.34 }, () => {
            head.cone('ginger', [0.88, 1.7], [0, 0, 0], { sides: 12 });
            head.cone('pink', [0.59, 1.27], [0, 0, 0.31], { sides: 12 });
          });
        }
        head.ball('ginger', [2.07, 1.62, 1.76], [0, 0, 0], { ...smooth, detail: 4 });
        head.ball('vanilla', [1.82, 0.95, 1.66], [0, -0.62, 0.16], smooth);
        for (const side of pair) {
          head.ball('ink', [0.21, 0.32, 0.17], [side * 0.81, 0.02, 1.56], smooth);
          head.ball('snow', 0.076, [side * 0.81 - 0.03, 0.11, 1.7], { glow: 1 });
          head.ball('blush', [0.33, 0.18, 0.14], [side * 1.28, -0.32, 1.29], { turn: side * 0.61 });
          for (const line of [-1, 0, 1]) {
            head.bar('ink', [side * 1.51, -0.39 + line * 0.13, 1.11], [side * 2.44, -0.29 + line * 0.38, 1.21], 0.058);
          }
        }
        head.ball('ink', [0.18, 0.13, 0.12], [0, -0.15, 1.82]);
        for (const side of pair) {
          for (let i = 0; i <= 6; i++) head.ball('ink', 0.056, [side * i * 0.068, -0.23 - Math.sin(i * Math.PI / 6) * 0.16, 1.78]);
        }
        head.group({ at: [0, 1.05, 0.28], lean: 0.07 }, () => {
          head.ball('ink', [1.1, 0.14, 1.27], [0, 0.1, 0.48], smooth);
          head.post('blue', [0.95, 0.59, 1.27], [0, 0.1, 0], { sides: 16 });
          head.ring('gold', [1.02, 0.09], [0, 0.22, 0], round);
          head.ball('hat', [1.32, 0.31, 1.32], [0, 0.73, 0], smooth);
          star(head, 'gold', [0, 0.6, 1.29], 0.42);
        });
      }, (head, t) => { head.rotation.y = Math.sin(t * 1.37) * 0.15; });
      ship.group({ at: [0, 1.39, 2.12], tilt: -0.29, lean: -0.1 }, () => envelope(ship));
      for (const side of pair) ship.ball('vanilla', [0.48, 0.49, 0.48], [side * 1.18, 1.14, 2.12], smooth);
    }, (ship, t) => {
      ship.position.y = Math.sin(t * 2.1) * 0.19;
      ship.rotation.z = Math.sin(t) * 0.044;
    });
  }

  function wild(k, { room }) {
    if (room > 2 && k.chance(0.68)) {
      k.group({ at: [0, 0.93, 0], turn: front, tilt: -0.48, scale: k.random(0.54, 1.24) }, () => {
        k.ball('rock', [1.47, 1.13, 1.27], [0, 0, 0], { detail: 0 });
        for (const [x, y, z] of [[-0.37, 0.15, 1], [0.7, 0.34, 0.76], [0.22, -0.43, 0.97]]) {
          k.ball('shade', [0.26, 0.22, 0.16], [x, y, z], { detail: 0 });
        }
        k.ball('rock', 0.35, [1.84, 0.64, -0.21], { detail: 0 });
      });
    } else if (k.chance(0.21)) {
      k.group({ at: [0, 0.05, 0], turn: front, tilt: -0.72, scale: k.random(0.16, 0.47) }, () => {
        const color = k.pick(['snow', 'aqua', 'gold']);
        for (const lean of [0, Math.PI / 2]) k.ball(color, [0.13, 1, 0.11], [0, 0, 0], { glow: 1, lean });
      });
    }
  }

  function roamer(k) {
    k.ball('steel', 0.52, [0, 0, 0]);
    k.ring('gold', [0.51, 0.09]);
    for (const x of pair) {
      k.box('hat', [1.45, 0.15, 0.95], [x * 1.21, 0, 0]);
      for (let i = 0; i < 4; i++) k.box('ice', [0.05, 0.03, 0.95], [x * (0.53 + i * 0.45), 0.15, 0]);
    }
    k.post('snow', [0.06, 0.47], [0, 0.47, 0]);
    k.ball('red', 0.13, [0, 0.98, 0], { glow: 1, blink: 1.42 });
  }

  return Townlet.defineWorld({
    id: 'star-post', shape: 'round', around: 'space', air: 'none',
    light: { from: [-0.42, 0.9, 0.63], sun: 1.14, sky: 1.06 },
    look: { haze: 0.33, edges: { color: 'ink', width: 0.81, strength: 0.09 } },
    day: {
      water: '#443c94', deep: '#100f39', foam: '#ffffff', haze: '#222258', sky: '#f2ecff', ground: '#734da7',
      rock: '#555192', shade: '#322f70', ink: '#1c1642', steel: '#7398cb', snow: '#fffaff', vanilla: '#fff2d5',
      gold: '#ffce30', red: '#f43153', blush: '#ff5483', tongue: '#ff6987', ginger: '#ff9539',
      moss: '#66df70', lime: '#b8f050', leaf: '#14b570', frost: '#a4edff', ice: '#5dccfd', hat: '#395edd',
      skyBlue: '#83ddff', blue: '#2541b9', aqua: '#67fae7', teal: '#0bbcaa', sugar: '#ff8bc3', berry: '#ff377e',
      pink: '#ff9cb5', dune: '#ffb72f', crater: '#e38214', flare: '#fc4a3c', ash: '#8f3055', lava: '#ff8631',
      orbit: '#a978ff', lilac: '#dc9cff', panel: '#fff8df',
    },
    night: { panel: '#edeaff' },
    rules: {
      waiting: { like: 'planning', shows: ['hall'] },
      delivered: { like: 'ready', shows: ['hall', 'flag'] },
    },
    parts: { hall, landmark: postmaster, flag, wild, roamer, ground() {}, bridge() {}, keepsake() {} },
  });
}
