/**
 * The CI of any repository on GitHub as a town: `node examples/ci.js nodejs/node`.
 *
 * Every run is a place and its jobs are the crew. Set GITHUB_TOKEN to see the jobs and to look more
 * often; without one GitHub allows about one question a minute.
 */

import { setTimeout as sleep } from 'node:timers/promises';
import { serve } from './serve.js';

const { GITHUB_TOKEN: token, GITHUB_API: api = 'https://api.github.com', PORT: port = 4747 } = process.env;
const repository = process.argv[2] ?? 'nodejs/node';
const HOUR = 3600000;

const ask = async (path) => {
  const response = await fetch(`${api}/repos/${repository}/actions/${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!response.ok) throw new Error(`GitHub says ${response.status} to ${path}`);
  return response.json();
};

/** What GitHub calls it, in the words of the town. */
const states = { queued: 'planning', pending: 'planning', requested: 'planning', in_progress: 'working', waiting: 'waiting', success: 'done', failure: 'failed', timed_out: 'failed', action_required: 'waiting' };

const asPlace = async (run) => {
  const jobs = token && run.status === 'in_progress' ? (await ask(`runs/${run.id}/jobs?per_page=30`)).jobs : [];
  const finished = jobs.filter((job) => job.status === 'completed').length;
  return {
    id: String(run.id),
    name: run.name,
    note: run.display_title,
    state: states[run.conclusion ?? run.status] ?? 'done',
    progress: jobs.length ? finished / jobs.length : undefined,
    crew: jobs.length ? jobs.map((job) => ({ id: String(job.id), name: job.name, state: job.status === 'completed' ? 'done' : 'working' })) : [run.actor?.login ?? 'someone'],
    link: run.html_url,
    facts: { Branch: run.head_branch, Commit: run.head_sha.slice(0, 7), Event: run.event },
  };
};

const { send } = await serve(Number(port));
for (;;) {
  try {
    const { workflow_runs: runs } = await ask('runs?per_page=30');
    // Finished runs stay for an hour. After that the clearing crew comes.
    const fresh = runs.filter((run) => run.status !== 'completed' || Date.now() - Date.parse(run.updated_at) < HOUR);
    send({ type: 'town', places: await Promise.all(fresh.map(asPlace)) });
    send({ type: 'stat', id: 'open', label: 'Running', value: runs.filter((run) => run.status !== 'completed').length });
    const judged = runs.filter((run) => ['success', 'failure'].includes(run.conclusion));
    send({ type: 'stat', id: 'green', label: 'Green', value: judged.filter((run) => run.conclusion === 'success').length / (judged.length || 1), format: 'percent' });
  } catch (error) {
    console.error(error.message);
  }
  await sleep(token ? 15000 : 65000);
}
