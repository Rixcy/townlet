/** A made-up busy day, sent live: `node examples/live.js`. Replace the loop with your own events. */

import { setTimeout as sleep } from 'node:timers/promises';
import { busyDay } from '../src/simulator.js';
import { serve } from './serve.js';

const { send } = await serve(Number(process.env.PORT ?? 4747));

for (const { wait, message } of busyDay()) {
  if (wait) await sleep(wait * 1000);
  send(message);
}
