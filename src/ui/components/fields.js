import { html } from '../html.js';

/**
 * Radio buttons or checkboxes drawn as tappable tiles.
 * @param {string} name
 * @param {{ value: string|number, label: unknown, detail?: string }[]} options
 * @param {unknown} selected One value, or a list for checkboxes.
 */
export function choices(name, options, selected, { type = 'radio', large = false } = {}) {
  const chosen = [selected].flat().map(String);
  return html`
    <div class="choices ${large ? 'choices--large' : ''}">
      ${options.map(({ value, label, detail }) => {
        const checked = chosen.includes(String(value)) ? 'checked' : '';
        return html`
          <label class="choice">
            <input type="${type}" name="${name}" id="${name}-${value}" value="${value}" ${checked} />
            <span class="choice__label">${label}</span>
            ${detail && html`<small class="choice__detail">${detail}</small>`}
          </label>
        `;
      })}
    </div>
  `;
}

/** Buttons where one is on at a time. As tabs, they share the full width. */
export function segmented({ id, action, options, selected, label, isTabs = false }) {
  return html`
    <div class="segmented ${isTabs ? 'segmented--tabs' : ''}" role="group" aria-label="${label}">
      ${options.map(({ value, label: text }) => {
        const isOn = String(value) === String(selected);
        return html`
          <button
            type="button"
            class="segmented__option"
            id="${id}-${value}"
            data-action="${action}"
            data-name="${id}"
            data-value="${value}"
            aria-pressed="${isOn ? 'true' : 'false'}"
          >
            ${text}
          </button>
        `;
      })}
    </div>
  `;
}

export function progressBar(share) {
  const percent = Math.max(0, Math.min(100, share * 100));
  return html`<div class="progress"><i style="width:${percent}%"></i></div>`;
}

export const selectOptions = (options, selected) =>
  options.map(
    ({ value, label }) =>
      html`<option value="${value}" ${String(value) === String(selected) ? 'selected' : ''}>
        ${label}
      </option>`,
  );
