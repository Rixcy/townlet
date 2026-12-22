/**
 * Rules say what a state looks like: its words, its colour, the parts that show it and what the
 * crew does meanwhile. Other subjects get their own states by borrowing from these:
 *
 *   rules: { deploying: { like: 'working', label: 'Deploying' }, down: { like: 'waiting', label: 'Down' } }
 */

/**
 * @typedef {object} Rule
 * @property {string} label the words under a place's name
 * @property {string} color a palette colour
 * @property {string[]} shows the parts that stand on the plot, besides the homes of the crew
 * @property {'gather' | 'build' | 'inspect' | 'wait' | 'cheer' | 'rest'} crew what the crew does
 * @property {number} urgency higher goes first, both in the queue and when labels need room
 * @property {number} level how tall the hall is, from 0 to 5, when a place sends no progress
 * @property {boolean} keeps whether the place is remembered in the middle of town
 */

/** @typedef {Partial<Rule> & { like?: string }} RuleInput */

/** @type {Record<string, Rule>} */
const defaultRules = {
  planning: { label: 'Planning', color: 'planning', shows: ['site', 'plan'], crew: 'gather', urgency: 1, level: 0, keeps: false },
  working: { label: 'Working', color: 'working', shows: ['hall', 'works'], crew: 'build', urgency: 2, level: 2, keeps: false },
  reviewing: { label: 'In review', color: 'reviewing', shows: ['hall', 'tower'], crew: 'inspect', urgency: 3, level: 4, keeps: false },
  waiting: { label: 'Needs you', color: 'waiting', shows: ['hall', 'signal'], crew: 'wait', urgency: 9, level: 0, keeps: false },
  ready: { label: 'Ready', color: 'ready', shows: ['hall', 'bunting'], crew: 'cheer', urgency: 4, level: 5, keeps: false },
  done: { label: 'Done', color: 'done', shows: ['hall', 'flag'], crew: 'rest', urgency: 1, level: 5, keeps: true },
  failed: { label: 'Failed', color: 'failed', shows: ['ruin'], crew: 'rest', urgency: 7, level: 2, keeps: false },
  // What a place looks like once it is gone, until the clearing crew has been.
  gone: { label: 'Clearing', color: 'clearing', shows: ['ruin'], crew: 'rest', urgency: 0, level: 0, keeps: false },
};

/** Words for a state that came without any: 'in_progress' becomes 'In progress'. @param {string} state */
export function wordsFor(state) {
  const words = state.replace(/[_-]+/g, ' ').trim() || state;
  return words[0].toUpperCase() + words.slice(1);
}

/**
 * Lays rules over each other, later ones on top. A new state starts from the one it is `like`.
 * @param {...(Record<string, RuleInput> | undefined)} layers
 * @returns {Record<string, Rule>}
 */
export function mergeRules(...layers) {
  /** @type {Record<string, Rule>} */
  const rules = { ...defaultRules };
  for (const layer of layers) {
    for (const [state, { like, ...change }] of Object.entries(layer ?? {})) {
      const base = rules[like ?? state] ?? rules.working;
      rules[state] = { ...base, label: wordsFor(state), ...(state in rules && !like ? { label: base.label } : {}), ...change };
    }
  }
  return rules;
}
