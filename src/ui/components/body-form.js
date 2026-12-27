/** Height, body weight, sex and calories: everything the suggested weights and speeds are worked out from. */
import { formatNumber, parseNumber } from '../../content/format.js';
import { readHeight, toFeet } from '../../domain/body.js';
import { convertWeight } from '../../domain/loads.js';
import { html } from '../html.js';
import { readBodyWeight } from './body-weight.js';
import { choices } from './fields.js';

const SEX_OPTIONS = [
  { value: 'f', label: 'Female' },
  { value: 'm', label: 'Male' },
  { value: 'x', label: 'I would rather not say' },
];
const UNIT_OPTIONS = [
  { value: 'kg', label: 'kg and cm' },
  { value: 'st', label: 'stones and feet' },
];
const LB_PER_STONE = 14;

/** What to put in the fields, from a height in centimetres and a logged weight. */
export function toFields({ height, weight }, unit) {
  const { feet, inches } = height ? toFeet(height) : {};
  const pounds = weight && convertWeight(weight.w, weight.unit, 'lb');
  return {
    cm: height ?? '',
    feet: feet ?? '',
    inches: inches ?? '',
    weight: !weight
      ? ''
      : unit === 'st'
        ? Math.floor(pounds / LB_PER_STONE)
        : formatNumber(convertWeight(weight.w, weight.unit, unit)),
    pounds: weight && unit === 'st' ? formatNumber(pounds % LB_PER_STONE) : '',
  };
}

const numberField = (id, name, label, unit, value) => html`
  <label class="unit-field">
    <input
      id="${id}"
      name="${name}"
      inputmode="decimal"
      autocomplete="off"
      aria-label="${label}"
      value="${value}"
    />
    ${unit}
  </label>
`;

const heightFields = (unit, { cm, feet, inches }) =>
  unit === 'st'
    ? [
        numberField('body-feet', 'feet', 'Height, feet', 'ft', feet),
        numberField('body-inches', 'inches', 'Height, inches', 'in', inches),
      ]
    : numberField('body-cm', 'cm', 'Height in cm', 'cm', cm);

const weightFields = (unit, { weight, pounds }) =>
  unit === 'st'
    ? [
        numberField('body-now', 'weight', 'Weight, stones', 'st', weight),
        numberField('body-now-lb', 'pounds', 'Weight, pounds', 'lb', pounds),
      ]
    : numberField('body-now', 'weight', 'Weight in kg', 'kg', weight);

export const unitQuestion = (unit) => choices('body', UNIT_OPTIONS, unit === 'st' ? 'st' : 'kg');

export const heightQuestion = (unit, fields) => html`
  <p class="question"><b>Your height</b></p>
  <div class="cluster">${heightFields(unit, fields)}</div>
`;

export const weightQuestion = (unit, fields) => html`
  <p class="question"><b>Your weight</b></p>
  <div class="cluster">${weightFields(unit, fields)}</div>
`;

export const sexQuestion = (sex) => html`
  <p class="question"><b>Your sex</b></p>
  ${choices('sex', SEX_OPTIONS, sex ?? '')}
`;

/** @param {{ sex?: string, unit: string, fields: object, hideCalories?: boolean }} answers */
export const bodyFields = ({ sex, unit, fields, hideCalories }) => html`
  ${unitQuestion(unit)} ${heightQuestion(unit, fields)} ${weightQuestion(unit, fields)} ${sexQuestion(sex)}
  <p class="small muted">
    Men and women start with different weights. Leave it out and you get the lighter ones.
  </p>
  <label class="check-line question">
    <input type="checkbox" id="show-calories" name="calories" value="1" ${hideCalories ? '' : 'checked'} />
    <span>
      Show me the calories I use. Leave this off if numbers like that make you worry about food or your
      weight.
    </span>
  </label>
`;

/**
 * @param {FormData} form
 * @returns {{ sex?: string, unit: string, fields: object, hideCalories: boolean }} As typed, to show again.
 */
export function readBodyFields(form, before) {
  const get = (name) => (form.has(name) ? String(form.get(name)) : before.fields[name]);
  return {
    sex: form.get('sex') ?? undefined,
    unit: form.get('body') ?? before.unit,
    hideCalories: !form.has('calories') || undefined,
    fields: Object.fromEntries(['cm', 'feet', 'inches', 'weight', 'pounds'].map((name) => [name, get(name)])),
  };
}

/** @returns {{ height?: number, weight?: object, error?: string }} Empty fields are fine. */
export function parseBody({ unit, fields }) {
  const isImperial = unit === 'st';
  const hasHeight = isImperial ? fields.feet || fields.inches : fields.cm;
  const height = readHeight(
    isImperial
      ? { feet: parseNumber(fields.feet), inches: parseNumber(fields.inches) }
      : { cm: parseNumber(fields.cm) },
  );
  if (hasHeight && !height)
    return {
      error: `Check your height. It should be in ${isImperial ? 'feet and inches' : 'cm, such as 170'}.`,
    };
  const weight = readBodyWeight(fields, isImperial ? 'st' : 'kg');
  if ((fields.weight || fields.pounds) && !weight)
    return { error: `Check your weight. It should be in ${isImperial ? 'stones and pounds' : 'kg'}.` };
  return { height: height ?? undefined, weight: weight ?? undefined };
}

/** The same answers in the other unit. */
export const switchUnit = (answers, unit) => ({
  ...answers,
  unit,
  fields: toFields(parseBody(answers), unit),
});
