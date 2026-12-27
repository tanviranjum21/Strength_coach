/** Asks for what the suggestions need, right where a workout starts, and only for what is missing. */
import { formatList } from '../../content/format.js';
import { AGES } from '../../content/start.js';
import { getMissingDetails, saveBody } from '../../services/body.js';
import { getDraft, setDraft } from '../../services/drafts.js';
import { getBodyUnit, today } from '../../services/selectors.js';
import { onActions, onForms, onInputs } from '../events.js';
import { $, html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';
import {
  heightQuestion,
  parseBody,
  readBodyFields,
  sexQuestion,
  switchUnit,
  toFields,
  unitQuestion,
  weightQuestion,
} from './body-form.js';
import { choices } from './fields.js';

/** The day it was put off. It comes back the next day. */
const LATER = 'details-later';

/** What was typed, while the units are being switched. */
let draft = null;
addEventListener('hashchange', () => (draft = null));

const getAnswers = () => draft ?? { unit: getBodyUnit() === 'st' ? 'st' : 'kg', fields: toFields({}, 'kg') };
const readForm = () => {
  const form = new FormData($('[data-form=details]'));
  return { ...readBodyFields(form, getAnswers()), age: form.get('age') ?? undefined };
};

const ageQuestion = (age) => html`
  <p class="question"><b>Your age</b></p>
  ${choices(
    'age',
    Object.entries(AGES).map(([value, label]) => ({ value, label })),
    age ?? '',
  )}
`;

export function missingDetails() {
  const missing = getMissingDetails();
  if (!missing.length || getDraft(LATER) === today()) return null;
  const { unit, fields, sex, age } = getAnswers();
  const has = (name) => missing.includes(name);
  return html`
    <section class="container missing-details" id="missing-details" aria-labelledby="details-title">
      <form class="notice" data-form="details" data-input="details:answer" novalidate>
        <h2 id="details-title">Add your ${formatList(missing)} first</h2>
        <p>Without ${missing.length > 1 ? 'them' : 'it'}, your weights and calories are only a guess.</p>
        ${(has('weight') || has('height')) && unitQuestion(unit)}
        ${has('weight') && weightQuestion(unit, fields)} ${has('height') && heightQuestion(unit, fields)}
        ${has('age') && ageQuestion(age)} ${has('sex') && sexQuestion(sex)}
        <p class="form-error" id="error-details" role="alert"></p>
        <div class="cluster question">
          <button class="button button--primary button--large">Save my details</button>
          <button type="button" class="button button--link" id="details-later" data-action="details:later">
            Not today
          </button>
        </div>
      </form>
    </section>
  `;
}

onInputs({
  'details:answer'(input) {
    $('#error-details').textContent = '';
    if (input.name !== 'body') return;
    // The fields on screen are still in the unit from before.
    draft = switchUnit({ ...readForm(), unit: getAnswers().unit }, input.value);
    renderInPlace(input.id);
  },
});

onForms({
  details() {
    const answers = readForm();
    const { error, height, weight } = parseBody(answers);
    const { sex, age, unit } = answers;
    const given = Object.fromEntries(
      Object.entries({ height, weight, sex, age }).filter(([, value]) => value),
    );
    const isEmpty = !Object.keys(given).length;
    if (error || isEmpty) {
      $('#error-details').textContent = error ?? 'Fill in what you can, or choose Not today.';
      return;
    }
    saveBody({ ...given, ...((height || weight) && { body: unit }) });
    draft = null;
    showToast('Saved. Your weights and calories now fit you.');
    renderInPlace(null);
  },
});

onActions({
  'details:later'() {
    setDraft(LATER, today());
    renderInPlace(null);
  },
});
