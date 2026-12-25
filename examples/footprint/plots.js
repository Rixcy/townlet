import { Layout } from '../../src/layout.js';
import { hash } from '../../src/random.js';
import { Viewer } from '../../src/viewer.js';

const layout = new Layout('square');

// Keep neighbouring files together. Claim a neighbourhood for each folder, then put its
// largest files near the middle so that the rows along the front don't hide the rest.
export function arrange(files) {
  const cells = files.map((_, i) => layout.cell(i + 1));
  const groups = new Map();
  for (const file of files) {
    if (!groups.has(file.group)) groups.set(file.group, []);
    groups.get(file.group).push(file);
  }
  const radius = Math.sqrt(files.length);
  const tallest = radius * 5.3;
  const towers = [];
  let angle = -2.85;
  for (const group of [...groups.keys()].sort((a, b) => a.order - b.order)) {
    const here = groups.get(group);
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius * .78;
    const distance = ({ q, r }) => (q - r - x) ** 2 + (q + r - y) ** 2;
    const lots = cells.sort((a, b) => distance(a) - distance(b)).splice(0, here.length);
    const centre = lots.reduce((sum, { q, r }) => sum + q - r, 0) / here.length;
    const rank = ({ q, r, index }) => (q - r - centre) ** 2 + (q + r + radius * .18) ** 2 + hash(String(index)) % 17;
    lots.sort((a, b) => rank(a) - rank(b));
    lots.forEach((cell, i) => {
      const file = here[i];
      // A square-root scale keeps tiny source files visible next to large binary assets.
      const amount = Math.sqrt(file.size / (files[0].size || 1));
      towers[cell.index - 1] = { cell, file, color: group.color, amount, height: 1.4 + amount * tallest };
    });
    angle += Math.PI * 2 * here.length / files.length;
  }
  return towers;
}

// Townlet looks along the diagonal of the grid. Project the same boxes onto a square SVG,
// both for picking individual faces and for drawing the whole map on machines without WebGL.
export function project(towers, flat, width, scale) {
  const viewer = new Viewer();
  viewer.fit([layout.cell(0), ...towers.map(t => t.cell)], 1, flat ? 1 : 0);
  const camera = viewer.tick(.1, 0, true);
  const unit = 500 / camera.size;
  const half = unit * scale * width / Math.SQRT2;
  const depth = half * Math.sin(camera.steep);
  for (const tower of towers) {
    const x = tower.cell.x * scale - camera.x, z = tower.cell.z * scale - camera.z;
    tower.x = 500 + (x - z) * unit / Math.SQRT2;
    tower.y = 500 + (x + z) * unit * Math.sin(camera.steep) / Math.SQRT2;
    tower.rise = flat ? 0 : tower.height * scale * unit * Math.cos(camera.steep);
  }
  return { half, depth };
}
