/** Today's cardio: which kind, how fast and for how long, with a minus and a plus for each. */
import {
  DIAL_NAMES,
  describeHow,
  describePace,
  explainCardio,
  formatDial,
  nameCardio,
} from '../../content/cardio.js';
import { parseNumber, pluralize } from '../../content/format.js';
import { CARDIO_TYPES } from '../../content/options.js';
import { ACTIVITIES, clampSetting } from '../../domain/cardio.js';
import { getCardioCalories, suggestActivity, suggestSettings } from '../../services/body.js';
import { getCardioRun } from '../../services/cardio-run.js';
import { getCardio, getMood, getSteps } from '../../services/steps.js';
import { onActions, onChanges, onInputs } from '../events.js';
import { $, html } from '../html.js';
import { renderInPlace } from '../router.js';
import { weightPrompt } from './calories-used.js';
import { selectOptions } from './fields.js';
import { button, card } from './step-card.js';
import { calories, stepper } from './stepper.js';

/** What was changed on the card, until it is done. @type {{ type?: string, settings?: object, min?: number }} */
let changes = {};
export const resetCardio = () => (changes = {});

const isTired = () => getMood() === 'tired';
export const didTrain = () => getSteps().some(({ key, status }) => key === 'train' && status === 'done');

/** The suggestion, with the changes somebody made on top. */
function getPlan() {
  const suggested = suggestActivity();
  const type = changes.type ?? suggested.type;
  const { settings, reason } = suggestSettings(type, isTired());
  const { done, goal } = getCardio();
  return {
    type,
    set: { ...settings, ...changes.settings },
    min: changes.min ?? goal - done,
    why: explainCardio(type === suggested.type ? suggested.reason : null, reason),
  };
}

/** What gets logged. */
export const getCardioEntry = () => {
  const { type, set, min } = getPlan();
  return { type, min, ...(ACTIVITIES[type]?.dials && { set }) };
};

const summary = ({ type, set, min, why }) => html`
  <p>${describeHow(type, set)} ${describePace(type, set, min, didTrain())}</p>
  <p class="small">${why} ${calories(getCardioCalories({ type, set, min }))} ${weightPrompt()}</p>
`;

const getTitle = ({ type, min }) =>
  getCardio().done
    ? `${pluralize(min || 0, 'minute')} of cardio to go`
    : `Cardio, ${nameCardio(type, min || 0)}`;

export function cardioCard() {
  if (getCardioRun()) {
    return card(
      'Your cardio is still open',
      'The clock is where you left it.',
      button('cardio:open', 'Back to the timer'),
    );
  }
  const plan = getPlan();
  const { type, set, min } = plan;
  return card(
    getTitle(plan),
    null,
    html`
      <form class="cardio-step" data-form="cardio-step">
        <label class="field">
          What
          <select id="cardio-step-type" name="type" data-change="cardio:type">
            ${selectOptions(
              CARDIO_TYPES.map((value) => ({ value, label: value })),
              type,
            )}
          </select>
        </label>
        <label class="field">
          Minutes
          <input
            id="cardio-step-minutes"
            name="minutes"
            inputmode="numeric"
            value="${min ?? ''}"
            data-input="cardio:minutes"
          />
        </label>
        <div class="cardio-step__dials">
          ${Object.keys(ACTIVITIES[type]?.dials ?? {}).map((name) =>
            stepper({
              id: `cardio-${name}`,
              label: DIAL_NAMES[name],
              text: formatDial(name, set[name]),
              action: 'cardio:dial',
              data: { field: name },
            }),
          )}
        </div>
        <div class="cardio-step__how" id="cardio-how">${summary(plan)}</div>
        ${button('cardio:start', 'Start the timer', { kind: 'primary' })}
        <button class="button button--large" id="cardio-done">I have done it already</button>
      </form>
      <div class="cluster">${button('step:skip', 'Not today', { value: 'cardio', kind: 'link' })}</div>
    `,
  );
}

onActions({
  'cardio:dial'({ id, dataset: { field, value } }) {
    const { type, set } = getPlan();
    const { step } = ACTIVITIES[type].dials[field];
    changes = {
      ...changes,
      type,
      settings: {
        ...changes.settings,
        [field]: clampSetting(type, field, set[field] + step * Number(value)),
      },
    };
    renderInPlace(id);
  },
});

onChanges({
  'cardio:type'({ id, value }) {
    changes = { type: value, min: changes.min };
    renderInPlace(id);
  },
});

onInputs({
  'cardio:minutes'({ value }) {
    changes = { ...changes, min: Math.round(parseNumber(value) ?? 0) };
    $('#next-step h2').textContent = getTitle(getPlan());
    $('#cardio-how').innerHTML = summary(getPlan());
  },
});
