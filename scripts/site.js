/**
 * Builds the landing page into site/dist, ready for any host that serves files. With --serve it also
 * shows the page at http://localhost:4748 and builds it again whenever something changes.
 */

import { rm } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { context } from 'esbuild';

const outdir = 'site/dist';
const serving = process.argv.includes('--serve');
await rm(outdir, { recursive: true, force: true });

const site = await context({
  entryPoints: ['site/index.html', 'site/page.js', 'site/style.css', 'site/*.svg', 'site/*.jpg', 'site/*.webp', 'site/worlds/*.webp', 'site/states/*.webp', 'site/fonts/*'],
  outbase: 'site', outdir,
  bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: serving ? 'warning' : 'info',
  loader: { '.html': 'copy', '.svg': 'copy', '.jpg': 'copy', '.webp': 'copy', '.woff2': 'copy', '.txt': 'copy' },
  external: ['fonts/*', 'town-*.webp'],
});

// Keep the examples exactly as they run from the checkout, including their relative script tags.
const examples = await context({
  entryPoints: [
    'examples/busy-day.html',
    'dist/townlet.js', 'dist/townlet.js.map', 'examples/pins.js', 'examples/beat-bay/*', 'examples/star-post/*',
    'examples/token-keys/*', 'examples/token-keys/dist/encoder.js',
    'examples/diagram.js', 'examples/inter.woff2', 'examples/inter-OFL.txt',
    'examples/footprint/*', 'examples/footprint/dist/plots.js',
    'examples/overtone/*', 'examples/overtone/dist/track.js',
  ],
  outbase: '.', outdir,
  loader: { '.html': 'copy', '.js': 'copy', '.map': 'copy', '.css': 'copy', '.webp': 'copy', '.woff2': 'copy', '.txt': 'copy' },
});

if (serving) {
  await Promise.all([site.watch(), examples.watch()]);
  const host = '127.0.0.1';
  const { port } = await site.serve({ servedir: outdir, host });
  // esbuild turns away everyone who calls it by another name. Passing requests on lets a tunnel show the page as well.
  const server = createServer((asked, response) => {
    const { method, url: path, headers } = asked;
    asked.pipe(request({ host, port, method, path, headers: { ...headers, host: `${host}:${port}` } }, (answer) => {
      response.writeHead(answer.statusCode, answer.headers);
      answer.pipe(response);
    }).on('error', () => response.destroy()));
  });
  server.listen(process.env.PORT ?? 4748, () => console.log(`The page is at http://localhost:${server.address().port}`));
} else {
  await Promise.all([site.rebuild(), examples.rebuild()]);
  await Promise.all([site.dispose(), examples.dispose()]);
}
