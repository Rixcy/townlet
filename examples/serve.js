import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

/**
 * Everything a server has to do for a town: hand out the page, tell newcomers how things stand, and
 * pass on what happens after that.
 * @param {number} port
 * @returns {Promise<{ url: string, send: (message: object) => void, close: () => void }>}
 */
export async function serve(port) {
  const files = {
    '/': ['text/html', new URL('live.html', import.meta.url)],
    '/townlet.js': ['text/javascript', new URL('../dist/townlet.js', import.meta.url)],
  };
  const listeners = new Set();
  const places = new Map();
  const stats = new Map();
  /** What finished lately stands in the middle of town, so newcomers have to hear about it too. */
  const finished = [];

  const server = createServer((request, response) => {
    if (request.url === '/events') {
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      response.write(`data: ${JSON.stringify([...finished, { type: 'town', places: [...places.values()], stats: [...stats.values()] }])}\n\n`);
      listeners.add(response);
      request.on('close', () => listeners.delete(response));
      return;
    }
    const [type, file] = files[request.url] ?? [];
    if (!type) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': `${type}; charset=utf-8` }).end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(port, resolve));
  const url = `http://localhost:${server.address().port}`;
  console.log(`The town is at ${url}`);

  return {
    url,
    send(message) {
      const { type, id } = message;
      if (type === 'town') {
        places.clear();
        for (const place of message.places) places.set(place.id, place);
      } else if (type === 'place') places.set(id, { ...places.get(id), ...message });
      else if (type === 'stat') stats.set(id, { ...stats.get(id), ...message });
      else if (type === 'gone') {
        const place = { ...places.get(id), ...message };
        if (place.state === 'done') finished.push(place);
        if (finished.length > 9) finished.shift();
        places.delete(id);
      }
      for (const listener of listeners) listener.write(`data: ${JSON.stringify(message)}\n\n`);
    },
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}
