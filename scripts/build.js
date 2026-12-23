/** Bundles Townlet with everything it needs: one file for a script tag, one for an import. */

import { build } from 'esbuild';

const shared = { entryPoints: ['src/index.js'], bundle: true, minify: true, sourcemap: true, target: 'es2022', logLevel: 'info' };

await build({ ...shared, outfile: 'dist/townlet.js', format: 'iife', globalName: 'Townlet' });
await build({ ...shared, outfile: 'dist/townlet.mjs', format: 'esm' });
