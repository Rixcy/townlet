/**
 * Makes an element. Attributes that are undefined or false are left out.
 * @template {keyof HTMLElementTagNameMap} T
 * @param {T} tag
 * @param {Record<string, string | number | boolean | undefined>} [attributes]
 * @param {...(Node | string | undefined)} children
 * @returns {HTMLElementTagNameMap[T]}
 */
export function make(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== false) element.setAttribute(name, value === true ? '' : String(value));
  }
  element.append(...children.filter((child) => child !== undefined));
  return element;
}

/** Writes text only when it is new, which keeps the browser from laying out the page for nothing. @param {Element} element @param {string} text */
export function write(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

/** How long ago something was, in words. @param {number} ms */
export function ago(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h ${minutes % 60} min` : `${Math.floor(hours / 24)} d`;
}

/**
 * Writes a number the way a board does.
 * @param {number | string} value @param {string} format 'number', 'compact', 'percent', 'duration' or a currency
 */
export function format(value, format) {
  if (typeof value === 'string') return value;
  if (format === 'compact') return new Intl.NumberFormat(undefined, { notation: 'compact', maximumSignificantDigits: 3 }).format(value).toLowerCase();
  if (format === 'percent') return new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }).format(value);
  if (format === 'duration') {
    const [h, m, s] = [Math.floor(value / 3600), Math.floor((value % 3600) / 60), Math.floor(value % 60)];
    return h ? `${h}h ${String(m).padStart(2, '0')}m` : m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
  }
  if (/^[a-z]{3}$/i.test(format)) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: format }).format(value);
    } catch {
      // Three letters that are not a currency. A plain number will do.
    }
  }
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);
}
