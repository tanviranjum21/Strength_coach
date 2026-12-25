/** Typing a body weight in kilograms, pounds, or stones and pounds. */
import { parseNumber } from '../../content/format.js';
import { html } from '../html.js';

const LB_PER_STONE = 14;
/** The lightest and heaviest weight anybody should be able to log. */
const LIMITS_KG = [20, 400];
const KG_PER = { kg: 1, lb: 0.4536 };

/**
 * @param {string} id
 * @param {'kg'|'lb'|'st'} unit
 * @param {{ weight?: string, pounds?: string, hint?: string, action?: string }} [options]
 */
export function bodyWeightFields(id, unit, { weight = '', pounds = '', hint, action } = {}) {
  const field = (name, fieldId, label, placeholder, value) => html`
    <input
      class="input--short"
      id="${fieldId}"
      name="${name}"
      inputmode="decimal"
      autocomplete="off"
      aria-label="${label}"
      placeholder="${placeholder}"
      value="${value}"
      ${action && html`data-input="${action}"`}
    />
  `;
  if (unit !== 'st')
    return field('weight', id, `Body weight in ${unit}`, hint ?? `Weight in ${unit}`, weight);
  return [
    field('weight', id, 'Body weight, stones', 'Stones', weight),
    field('pounds', `${id}-lb`, 'Body weight, pounds', 'Pounds', pounds),
  ];
}

/** @returns {{ w: number, unit: 'kg'|'lb' }|null} Null when it is not a weight a person could have. */
export function readBodyWeight({ weight, pounds }, unit) {
  const whole = parseNumber(weight);
  if (whole === null) return null;
  const entry =
    unit === 'st' ? { w: whole * LB_PER_STONE + (parseNumber(pounds) ?? 0), unit: 'lb' } : { w: whole, unit };
  const kilos = entry.w * KG_PER[entry.unit];
  return kilos >= LIMITS_KG[0] && kilos <= LIMITS_KG[1] ? entry : null;
}
