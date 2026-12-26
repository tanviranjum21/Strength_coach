import { html } from '../html.js';

/** A row of circles that fill up, with the count in words. */
export const rounds = (done, total, period) => html`
  <ol class="rounds" aria-label="${done} of ${total} done ${period}">
    ${Array.from({ length: total }, (_, i) => html`<li class="${i < done ? 'is-done' : ''}"></li>`)}
    <li class="rounds__text">${done} of ${total} ${period}</li>
  </ol>
`;
