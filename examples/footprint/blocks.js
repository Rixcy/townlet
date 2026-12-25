// A place per file, with a square footprint and no roads or scenery. The map supplies the
// towers in plot order; a place's id is its index in that list.
const blockWidth = 9.4;
const capHeight = .85;
// Leave room in the camera frame for unusually tall files and their shadows.
const scale = .72;

function fileBlocks(towers) {
  // Round a corner of the square and repeat it on the other three sides.
  const half = blockWidth * scale / 2;
  const corner = [[1, .72], [.98, .84], [.93, .93], [.84, .98], [.72, 1]];
  const outline = [
    ...corner, ...corner.map(([x, z]) => [-z, x]),
    ...corner.map(([x, z]) => [-x, -z]), ...corner.map(([x, z]) => [z, -x]),
  ].map(([x, z]) => [x * half, z * half]);

  return Townlet.defineWorld({
    id: 'footprint', shape: 'square', around: 'land',
    day: { water: '#ffffff', shallow: '#ffffff', deep: '#ffffff', sky: '#eff3ff', ground: '#ccd7ff', sun: '#ffffff' },
    light: { from: [-.32, 1, .52], sky: 1.5, sun: .73 },
    look: { clouds: 0, haze: 0 },
    rules: { file: { shows: ['hall'] } },
    parts: {
      ground() {}, wild() {}, bridge() {}, landmark() {}, roamer() {},
      hall(k, { name }) {
        const { color, height, cell } = towers[name];
        const x = .8 - (1 - scale) * cell.x, z = .8 - (1 - scale) * cell.z;
        const body = (height - capHeight) * scale;
        k.slab(color, outline, body, [x, 0, z]);
        k.slab(color, outline, capHeight * scale, [x, body, z], { round: .06 });
      },
    },
  });
}
