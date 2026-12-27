/** A number with a minus and a plus, for people who would rather tap than type. */
import { html } from '../html.js';

/**
 * @param {{ id: string, label: string, text: string, action: string, data?: Record<string, string|number> }} options
 * `data` goes on both buttons. Their `data-value` is -1 or 1.
 */
export function stepper({ id, label, text, action, data = {} }) {
  const push = (value, name, sign) => html`
    <button
      type="button"
      class="dial__button"
      id="${id}-${name}"
      data-action="${action}"
      data-value="${value}"
      data-field="${data.field}"
      data-index="${data.index ?? ''}"
      aria-label="${label}: ${name}"
    >
      ${sign}
    </button>
  `;
  return html`
    <div class="dial" role="group" aria-label="${label}">
      <span class="dial__label">${label}</span>
      ${push(-1, 'less', '−')}
      <output class="dial__value" id="${id}">${text}</output>
      ${push(1, 'more', '+')}
    </div>
  `;
}

/** Such as "About 90 calories". Nothing when they are hidden or unknown. */
export const calories = (kcal) => kcal && html`<b class="calories">About ${kcal} calories</b>`;
