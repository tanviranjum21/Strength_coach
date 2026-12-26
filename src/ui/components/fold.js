/** A row that opens to show more. Closed rows keep each screen short, and stay as the reader left them. */
import { $$, html } from '../html.js';

const openFolds = new Set();
export const openFold = (id) => openFolds.add(id);
export const isFoldOpen = (id) => openFolds.has(id);

// "toggle" does not bubble, so it is caught on the way down.
document.addEventListener(
  'toggle',
  ({ target }) => {
    const id = target.dataset?.fold;
    if (!id) return;
    if (target.open) openFolds.add(id);
    else openFolds.delete(id);
  },
  true,
);

/** Call before a redraw: the browser can announce an opened row too late for it. */
export function rememberOpenFolds() {
  for (const { dataset } of $$('details[open][data-fold]')) openFolds.add(dataset.fold);
}

/** @param {{ id: string, title: string, note?: unknown, body: unknown }} row The note says what is inside. */
export const fold = ({ id, title, note, body }) => html`
  <details class="fold" id="fold-${id}" data-fold="${id}" ${isFoldOpen(id) ? 'open' : ''}>
    <summary>
      <h2>${title}</h2>
      ${note && html`<span class="fold__note">${note}</span>`}
    </summary>
    <div class="fold__body">${body}</div>
  </details>
`;

/** Looks like the rows above, and goes to another screen. */
export const foldLink = ({ href, title, note }) => html`
  <a class="fold fold--link" href="${href}">
    <h2>${title}</h2>
    ${note && html`<span class="fold__note">${note}</span>`}
  </a>
`;
