/** The form for a blood pressure or blood sugar reading, and what the result means. */
import { formatTime, parseNumber } from '../../content/format.js';
import {
  READING_ADVICE,
  READING_TYPES,
  STILL_WAITING,
  SUGAR_TIMES,
  SUGAR_UNITS,
  formatReading,
} from '../../content/readings.js';
import { getHoldReason } from '../../domain/health.js';
import { convertSugar, isValidPressure, isValidSugar } from '../../domain/readings.js';
import { getProfile, today } from '../../services/selectors.js';
import { addReading, getLatest, isSugarStopping, rate } from '../../services/readings.js';
import { onForms } from '../events.js';
import { $, html } from '../html.js';
import { render, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';
import { choices } from './fields.js';

const toOptions = (record) => Object.entries(record).map(([value, label]) => ({ value, label }));

/** What today's reading means. */
export function readingAdvice(reading) {
  const advice = READING_ADVICE[reading.type][rate(reading)];
  const isWaiting = getHoldReason(getProfile()) !== null || isSugarStopping();
  const { title, body, stops } = isWaiting && !advice.stops ? STILL_WAITING : advice;
  return html`
    <div class="${stops ? 'notice' : 'panel'} reading-advice">
      <h2>${title}</h2>
      <p><b>${formatReading(reading)}</b> at ${formatTime(reading.at)}.</p>
      <p>${body}</p>
    </div>
  `;
}

const pressureFields = () => html`
  <div class="reading-pair">
    <label class="field">
      Upper number
      <input id="reading-sys" name="sys" inputmode="numeric" autocomplete="off" placeholder="120" />
    </label>
    <span aria-hidden="true">/</span>
    <label class="field">
      Lower number
      <input id="reading-dia" name="dia" inputmode="numeric" autocomplete="off" placeholder="80" />
    </label>
  </div>
`;

const sugarFields = (unit) => html`
  <div class="field__row field__row--end">
    <label class="field field--short">
      Your reading
      <input id="reading-v" name="v" inputmode="decimal" autocomplete="off" />
    </label>
    <div role="group" aria-label="Unit">${choices('unit', toOptions(SUGAR_UNITS), unit)}</div>
  </div>
  <div role="group" aria-label="When you measured">${choices('when', toOptions(SUGAR_TIMES), 'other')}</div>
`;

export const readingForm = (type, { withDate = true } = {}) => html`
  <form class="reading-form" data-form="reading" data-type="${type}" novalidate>
    ${type === 'bp' ? pressureFields() : sugarFields(getLatest('glu')?.unit)}
    ${
      withDate &&
      html`
        <label class="field field--short">
          Day
          <input type="date" name="date" value="${today()}" max="${today()}" />
        </label>
      `
    }
    ${
      !getProfile().readingsAgreed &&
      html`
        <label class="consent">
          <input type="checkbox" name="agree" value="1" />
          <span>
            I agree to this site keeping my readings to shape my workouts and show my progress.
            <a href="privacy.html" target="_blank">How they are kept</a>
          </span>
        </label>
      `
    }
    <p class="form-error" role="alert"></p>
    <button class="button button--primary">Save reading</button>
  </form>
`;

/** @returns {string} What to correct, or an empty string. */
function findError(reading, form) {
  if (reading.type === 'bp' && !isValidPressure(reading)) {
    return 'Enter both numbers from the monitor, the higher one first.';
  }
  if (reading.type === 'glu') {
    if (!reading.unit) return 'Choose the unit your meter shows.';
    if (!isValidSugar(reading)) {
      const other = reading.unit === 'mg' ? 'mmol' : 'mg';
      return reading.v && isValidSugar({ v: reading.v, unit: other })
        ? `That looks like ${SUGAR_UNITS[other]}. Check the unit on your meter.`
        : `Enter the number from your meter in ${SUGAR_UNITS[reading.unit]}.`;
    }
  }
  if (!reading.date || reading.date > today()) return 'Choose today or an earlier day.';
  if (form.elements.agree && !form.elements.agree.checked) {
    return 'Tick the box to agree, so the reading can be kept.';
  }
  return '';
}

onForms({
  reading(form) {
    const { type } = form.dataset;
    const answers = new FormData(form);
    const date = answers.has('date') ? answers.get('date') : today();
    const reading =
      type === 'bp'
        ? { type, date, sys: parseNumber(answers.get('sys')), dia: parseNumber(answers.get('dia')) }
        : {
            type,
            date,
            v: parseNumber(answers.get('v')),
            unit: answers.get('unit'),
            when: answers.get('when'),
          };
    const error = findError(reading, form);
    $('.form-error', form).textContent = error;
    if (error) return;
    const undo = addReading(reading);
    render();
    $('.reading-advice')?.scrollIntoView({ block: 'center' });
    showToast(`${READING_TYPES[type]} saved.`, () => {
      undo();
      renderInPlace();
    });
  },
});

export const toUnit = (reading, unit) => convertSugar(reading.v, reading.unit, unit);
