/** Strength, yoga or both. It decides which tabs show and what Today asks for. */
import { TRAINING_TEXT, describeWeek } from '../../content/training.js';
import { doesLift } from '../../domain/training.js';
import { getProfile } from '../../services/selectors.js';
import { setTraining } from '../../services/training.js';
import { onChanges } from '../events.js';
import { html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';
import { showToast } from '../toast.js';
import { choices } from './fields.js';

export const TRAINING_OPTIONS = Object.entries(TRAINING_TEXT).map(([value, { name, detail }]) => ({
  value,
  label: name,
  detail,
}));

export const trainingChoice = () => html`
  <div data-change="training:choose">
    ${choices('train', TRAINING_OPTIONS, getProfile().train, { large: true })}
  </div>
`;

/** Asked once, of people who started before there was a choice. */
export const trainingOffer = () =>
  !getProfile().train &&
  html`
    <section class="container section" id="training-offer">
      <h2>What do you want to train?</h2>
      <p>The app shows only what you choose. You can change it in your profile.</p>
      ${trainingChoice()}
    </section>
  `;

onChanges({
  'training:choose'({ value }) {
    const before = getProfile();
    const undo = setTraining(value);
    // Setup never asked them about equipment or experience.
    if (doesLift(getProfile()) && !doesLift(before)) {
      navigate('setup');
      return showToast('Now check your days and equipment for lifting.');
    }
    renderInPlace();
    showToast(`Changed. ${describeWeek(getProfile())}.`, () => {
      undo();
      renderInPlace();
    });
  },
});
