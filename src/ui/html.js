/** A tiny template tag. Every value is escaped unless it was itself made with `html`. */

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ENTITIES[character]);

class SafeHtml {
  constructor(markup) {
    this.markup = markup;
  }
  toString() {
    return this.markup;
  }
}

function toMarkup(value) {
  if (value == null || typeof value === 'boolean') return '';
  if (Array.isArray(value)) return value.map(toMarkup).join('');
  return value instanceof SafeHtml ? value.markup : escapeHtml(value);
}

/** Lists are joined, and null, undefined, true and false print nothing. */
export function html(strings, ...values) {
  const markup = strings.reduce((result, part, i) => result + toMarkup(values[i - 1]) + part);
  return new SafeHtml(markup);
}

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
