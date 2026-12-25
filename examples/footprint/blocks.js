// A place per file, with a square footprint and no roads or scenery. The map supplies the
// towers in plot order; a place's id is its index in that list.
const blockWidth = 9.4;
// Leave room in the camera frame for unusually tall files and their shadows.
const scale = .72;

function fileBlocks(towers) {
  return Townlet.defineWorld({
    id: 'footprint', shape: 'square', around: 'land',
    day: { water: '#ffffff', shallow: '#ffffff', deep: '#ffffff', sky: '#eff3ff', ground: '#ccd7ff', sun: '#ffffff' },
    light: { from: [-.52, 1, .7], sky: 1.34, sun: .95 },
    look: { clouds: 0, haze: 0, edges: { color: '#ffffff', width: .85, strength: .32 } },
    rules: { file: { shows: ['hall'] } },
    parts: {
      ground() {}, wild() {}, bridge() {}, landmark() {}, roamer() {},
      hall(k, { name }) {
        const { color, height, cell } = towers[name];
        const x = .8 - (1 - scale) * cell.x, z = .8 - (1 - scale) * cell.z;
        k.box(color, [blockWidth * scale, height * scale, blockWidth * scale], [x, 0, z]);
      },
    },
  });
}
