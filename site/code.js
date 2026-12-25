/** Gives code its colours: words that name something, values, and the seven states in the colours of the town. */

export const $ = (/** @type {string} */ what, /** @type {ParentNode} */ where = document) => /** @type {HTMLElement} */ (where.querySelector(what));

const STATES = new Set(['planning', 'working', 'reviewing', 'waiting', 'ready', 'done', 'failed']);
/** A remark, a text with or without a colon after it, a number, a word with or without one, and everything else. */
const TOKEN = /((?<!:)\/\/.*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')(?=(\s*:)?)|(-?\d[\d.]*)|([\w$]+)(?=(\s*[:(])?)|(\s+)|(.)/g;

/** @param {string} text */
export function coloured(text) {
  const all = document.createDocumentFragment();
  let i = 0;
  for (const [token, remark, string, key, number, word, names, space] of text.matchAll(TOKEN)) {
    const state = string && string.slice(1, -1);
    const element = document.createElement(remark ? 's' : state && STATES.has(state) ? 'mark' : key || names ? 'b' : string || number ? 'u' : 'span');
    if (space) {
      all.append(space);
      continue;
    }
    if (element.localName === 'mark') element.style.setProperty('--tone', `var(--${state})`);
    if (state && /^#[0-9a-f]{6}$/i.test(state)) element.style.setProperty('--paint', state);
    element.style.setProperty('--i', String(i++));
    element.textContent = token;
    all.append(element);
  }
  return all;
}

/** Colours what an element says. @param {Element} element */
export const colour = (element) => element.replaceChildren(coloured(element.textContent ?? ''));

/** A message the way it goes over the line. @param {object} message */
export const written = (message) => `{${Object.entries(message).map(([name, value]) => `"${name}": ${JSON.stringify(value).replaceAll('","', '", "')}`).join(', ')}}`;

/** @param {string} text @returns {Promise<boolean>} whether it is on the clipboard now */
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Without permission, or on a page that is not secure, the old way often still works.
    const area = Object.assign(document.createElement('textarea'), { value: text });
    area.style.cssText = 'position:fixed;opacity:0';
    // Outside the active dialog a text area cannot take focus.
    (document.activeElement?.closest('dialog') ?? document.body).append(area);
    area.select();
    const done = document.execCommand('copy');
    area.remove();
    return done;
  }
}
