/** Workflow runs from GitHub as places. The CI example and the landing page both use this. */

/** What GitHub calls it, in the words of the town. */
const states = { queued: 'planning', pending: 'planning', requested: 'planning', in_progress: 'working', waiting: 'waiting', success: 'done', failure: 'failed', timed_out: 'failed', action_required: 'waiting' };

/** @param {any} run @param {any[]} [jobs] they are the crew, when you know them */
export function asPlace(run, jobs = []) {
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
}

/** Two numbers for the board. @param {any[]} runs */
export function asStats(runs) {
  const judged = runs.filter((run) => ['success', 'failure'].includes(run.conclusion));
  return [
    { type: 'stat', id: 'open', label: 'Running', value: runs.filter((run) => run.status !== 'completed').length },
    { type: 'stat', id: 'green', label: 'Green', value: judged.filter((run) => run.conclusion === 'success').length / (judged.length || 1), format: 'percent' },
  ];
}
