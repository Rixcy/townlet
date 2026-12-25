const paint = [[255, 176, 74], [255, 86, 46], [255, 63, 117], [191, 84, 246], [112, 120, 255]];

function phosphor(x) {
  const t = (paint.length - 1) * x;
  const i = Math.min(Math.floor(t), paint.length - 2);
  return '#' + paint[i].map((v, c) => Math.round(v + (paint[i + 1][c] - v) * (t - i)).toString(16).padStart(2, '0')).join('');
}

// The whole bank is one Townlet landmark. Seen from above, the empty 2:1 stage spans
// 50 by 25 units. Pivot the meters at its near edge so that they grow away from the listener.
function meterBank(levels) {
  const pitch = 50 / levels.length;
  return Townlet.defineWorld({
    id: 'overtone', around: 'space',
    day: { deep: '#000000', water: '#000000', foam: '#000000' },
    look: { haze: 0 },
    parts: {
      ground() {}, bridge() {}, wild() {}, roamer() {},
      landmark(k) {
        k.group({ turn: Math.PI / 4 }, () => {
          levels.forEach((_, i) => {
            const color = phosphor(i / (levels.length - 1));
            k.moving({ at: [(i + .5) * pitch - 25, 0, 13.5] }, bar => {
              bar.box(color, [pitch * .74, .4, 25], [0, 0, -12.5], { glow: 1 });
            }, bar => { bar.scale.z = Math.max(.0001, levels[i]); });
          });
        });
      },
    },
  });
}
