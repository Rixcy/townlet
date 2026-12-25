/**
 * The CI of any repository on GitHub as a town: `node examples/ci.js nodejs/node`.
 *
 * Every run is a place and its jobs are the crew. Set GITHUB_TOKEN to see the jobs and to look more
 * often; without one GitHub allows about one question a minute.
 */

import { setTimeout as sleep } from 'node:timers/promises';
import { asPlace, asStats } from './runs.js';
import { serve } from './serve.js';

const { GITHUB_TOKEN: token, GITHUB_API: api = 'https://api.github.com', PORT: port = 4747 } = process.env;
const repository = process.argv[2] ?? 'nodejs/node';
const HOUR = 3600000;

const ask = async (path) => {
  const response = await fetch(`${api}/repos/${repository}/actions/${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!response.ok) throw new Error(`GitHub says ${response.status} to ${path}`);
  return response.json();
};

const placeOf = async (run) => asPlace(run, token && run.status === 'in_progress' ? (await ask(`runs/${run.id}/jobs?per_page=30`)).jobs : []);

const { send } = await serve(Number(port));
for (;;) {
  try {
    const { workflow_runs: runs } = await ask('runs?per_page=30');
    // Finished runs stay for an hour. After that the clearing crew comes.
    const fresh = runs.filter((run) => run.status !== 'completed' || Date.now() - Date.parse(run.updated_at) < HOUR);
    send({ type: 'town', places: await Promise.all(fresh.map(placeOf)) });
    asStats(runs).forEach(send);
  } catch (error) {
    console.error(error.message);
  }
  await sleep(token ? 15000 : 65000);
}
