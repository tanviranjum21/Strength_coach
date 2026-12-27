/** Height, weight and sex, for people who skipped them at the start or want to change them. */
import { saveBody } from '../../services/body.js';
import {
  getActiveSession,
  getBodyUnit,
  getProfile,
  getWeightsOldestFirst,
} from '../../services/selectors.js';
import { bodyFields, parseBody, readBodyFields, switchUnit, toFields } from '../components/body-form.js';
import { onForms, onInputs } from '../events.js';
import { $, html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

/** What was typed, while the units are being switched. */
let draft = null;

function getSaved() {
  const { sex, height, hideCalories, care } = getProfile();
  const unit = getBodyUnit() === 'st' ? 'st' : 'kg';
  const weight = getWeightsOldestFirst().at(-1);
  return { sex: sex ?? care?.sex, hideCalories, unit, fields: toFields({ height, weight }, unit) };
}
const getAnswers = () => draft ?? getSaved();

addEventListener('hashchange', () => (draft = null));

export const bodyView = {
  tab: 'today',
  render: () => html`
    <section class="hero">
      <div class="container container--narrow section">
        <h1>About your body</h1>
        <p class="lead">
          I use it for the weights, speeds and calories I suggest. Skip anything you would rather keep to
          yourself.
        </p>
      </div>
    </section>
    <section class="container container--narrow section">
      <form class="setup" data-form="body" data-input="body:answer" novalidate>
        ${bodyFields(getAnswers())}
        <p class="form-error" id="error-body" role="alert"></p>
        <div class="cluster question">
          <button class="button button--primary button--large">Save</button>
          <a class="button button--link" href="#profile">Cancel</a>
        </div>
      </form>
    </section>
  `,
};

onInputs({
  'body:answer'(input) {
    $('#error-body').textContent = '';
    if (input.name !== 'body') return;
    // The fields on screen are still in the unit from before.
    const before = getAnswers();
    const typed = readBodyFields(new FormData($('[data-form=body]')), before);
    draft = switchUnit({ ...typed, unit: before.unit }, input.value);
    renderInPlace(input.id);
  },
});

onForms({
  body(form) {
    const saved = getSaved();
    const answers = readBodyFields(new FormData(form), saved);
    const { error, height, weight } = parseBody(answers);
    if (error) {
      $('#error-body').textContent = error;
      return;
    }
    const { sex, unit, hideCalories } = answers;
    const isSameWeight =
      String(toFields({ weight }, saved.unit).weight) === String(saved.fields.weight) &&
      String(toFields({ weight }, saved.unit).pounds) === String(saved.fields.pounds);
    saveBody({ sex, height, hideCalories, body: unit, ...(!isSameWeight && { weight }) });
    draft = null;
    showToast('Saved. Your suggestions follow it from now on.');
    navigate(getActiveSession() ? 'workout' : 'today');
  },
});
