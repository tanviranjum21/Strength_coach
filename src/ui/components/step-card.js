/** The one card that is up on Today, and its buttons. */
import { html } from '../html.js';

export const button = (action, label, { value = '', kind = 'accent', id = '' } = {}) => html`
  <button
    type="button"
    class="button button--${kind} ${kind === 'link' ? '' : 'button--large'}"
    data-action="${action}"
    data-value="${value}"
    id="${id || `${action.replace(':', '-')}${value && `-${value}`}`}"
  >
    ${label}
  </button>
`;

export const card = (title, detail, buttons) => html`
  <div class="next-step" id="next-step">
    <h2 tabindex="-1">${title}</h2>
    ${detail && html`<p>${detail}</p>`} ${buttons}
  </div>
`;

export const optionList = (action, options) => html`
  <div class="tap-list">
    ${options.map(
      ([value, name, detail]) => html`
        <button
          type="button"
          class="tap-list__item"
          id="${action.replace(':', '-')}-${value}"
          data-action="${action}"
          data-value="${value}"
        >
          <b>${name}</b>${detail && html`<span>${detail}</span>`}
        </button>
      `,
    )}
  </div>
`;
