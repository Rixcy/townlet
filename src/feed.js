/**
 * Listens to an address and hands on every message. It reads Server-Sent Events, lines of JSON, a
 * WebSocket, or a plain JSON answer that is asked for again and again. When the line drops it calls
 * back, waiting a little longer each time.
 */

const FIRST_WAIT = 1000;
const LONGEST_WAIT = 30000;
/** A plain answer is asked for again after this long. */
const AGAIN = 5000;

/**
 * Cuts a stream into messages. Feed it pieces of text in any size.
 * @returns {(chunk: string) => string[]}
 */
export function messageReader() {
  let rest = '';
  /** @type {string[]} */
  let event = [];
  return (chunk) => {
    const lines = (rest + chunk).split(/\r\n|\n|\r(?!$)/);
    rest = lines.pop() ?? '';
    /** @type {string[]} */
    const messages = [];
    for (const line of lines) {
      if (line === '') {
        // An empty line ends an event. Between lines of JSON it means nothing.
        if (event.length) messages.push(event.join('\n'));
        event = [];
      } else if (line.startsWith('data:')) event.push(line.slice(line[5] === ' ' ? 6 : 5));
      else if (/^\s*[[{]/.test(line)) messages.push(line);
    }
    return messages;
  };
}

/**
 * @param {string} url
 * @param {object} to
 * @param {(text: string) => void} to.onMessage
 * @param {() => void} to.onOpen called when the line is there, for the first time or again after a while without it
 * @param {Record<string, string>} [to.headers]
 * @returns {() => void} hangs up
 */
export function listen(url, { onMessage, onOpen, headers }) {
  const address = new URL(url, location.href);
  let wait = FIRST_WAIT;
  let closed = false;
  let down = true;
  /** @type {() => void} */
  let hangUp = () => {};
  /** @type {ReturnType<typeof setTimeout>} */
  let timer;

  const opened = () => {
    wait = FIRST_WAIT;
    if (down) onOpen();
    down = false;
  };
  const callBack = () => {
    if (closed) return;
    down = true;
    timer = setTimeout(call, wait * (0.8 + Math.random() * 0.4));
    wait = Math.min(LONGEST_WAIT, wait * 2);
  };

  const readSocket = () => {
    const socket = new WebSocket(address);
    socket.onopen = opened;
    socket.onmessage = ({ data }) => typeof data === 'string' && onMessage(data);
    socket.onclose = callBack;
    hangUp = () => socket.close();
  };

  const readStream = async () => {
    const abort = new AbortController();
    hangUp = () => abort.abort();
    try {
      const response = await fetch(address, { headers: { accept: 'text/event-stream, application/x-ndjson, application/json', ...headers }, signal: abort.signal, cache: 'no-store' });
      if (!response.ok || !response.body) throw new Error(`${response.status}`);
      opened();
      if (response.headers.get('content-type')?.includes('application/json')) {
        onMessage(await response.text());
        if (!closed) timer = setTimeout(call, AGAIN);
        return;
      }
      const read = messageReader();
      const stream = response.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let part = await stream.read(); !part.done; part = await stream.read()) read(part.value).forEach(onMessage);
      read('\n\n').forEach(onMessage);
    } catch {
      // Whatever went wrong, calling back is the answer.
    }
    callBack();
  };

  const call = () => (/^wss?:$/.test(address.protocol) ? readSocket() : readStream());
  call();
  return () => {
    closed = true;
    clearTimeout(timer);
    hangUp();
  };
}
