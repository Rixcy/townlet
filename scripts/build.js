/** Bundles Townlet with everything it needs: one file for a script tag, one for an import. */

import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const shared = { entryPoints: ['src/index.js'], bundle: true, minify: true, sourcemap: true, target: 'es2022', logLevel: 'info' };

await build({ ...shared, outfile: 'dist/townlet.js', format: 'iife', globalName: 'Townlet' });
await build({ ...shared, outfile: 'dist/townlet.mjs', format: 'esm' });

// Only Token Keys needs the vocabulary. Keep it out of the library and usable from a file URL.
const license = await readFile('node_modules/gpt-tokenizer/LICENSE', 'utf8');
await build({
  ...shared, entryPoints: ['examples/token-keys/tokenize.js'], outfile: 'examples/token-keys/dist/encoder.js',
  format: 'iife', globalName: 'Tokenizer', charset: 'utf8', sourcemap: false, banner: { js: `/*! gpt-tokenizer\n${license}*/` },
});

// Footprint uses the same plots and camera for its pointer targets and its map without WebGL.
await build({
  ...shared, entryPoints: ['examples/footprint/plots.js'], outfile: 'examples/footprint/dist/plots.js',
  format: 'iife', globalName: 'Plots', sourcemap: false,
});

// A script tag can load the sample in a saved HTML starter or from a file URL, unlike fetch.
await build({
  ...shared, entryPoints: ['examples/overtone/audio/track.js'], outfile: 'examples/overtone/dist/track.js',
  format: 'iife', globalName: 'Overtone', loader: { '.ogg': 'binary' }, sourcemap: false,
});
