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
  entryPoints: ['site/index.html', 'site/page.js', 'site/style.css', 'site/still.jpg', 'site/worlds/*.webp', 'site/fonts/*'],
  outbase: 'site', outdir,
  bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: serving ? 'warning' : 'info',
  loader: { '.html': 'copy', '.jpg': 'copy', '.webp': 'copy', '.woff2': 'copy', '.txt': 'copy' },
  external: ['fonts/*', 'still.jpg'],
});

if (serving) {
  await site.watch();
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
  await site.rebuild();
  await site.dispose();
}
