/** What the app learned about somebody, which they can correct, and small trials to learn more. */
import { COMEBACK_TEXT, SIZES } from '../../content/barriers.js';
import { CHATS, TIME_NAMES, TRIALS, VOICES, describeTrial } from '../../content/coach.js';
import { pluralize } from '../../content/format.js';
import { WEEKDAYS, WEEKDAYS_FROM_MONDAY } from '../../content/options.js';
import { TIMES } from '../../domain/learned.js';
import { SIZE_KEYS } from '../../domain/sizes.js';
import { doesLift, getWeekGoal } from '../../domain/training.js';
import { TRIAL_DAYS, TRIAL_KEYS } from '../../domain/trials.js';
import {
  canTry,
  correct,
  endTrial,
  getMyFacts,
  getMyTrial,
  setChat,
  setVoice,
  startTrial,
} from '../../services/coach.js';
import { getName, getProfile } from '../../services/selectors.js';
import { choices, progressBar, segmented, selectOptions } from '../components/fields.js';
import { onActions, onChanges } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const FACTS = {
  time: {
    label: 'Your best time to train',
    options: TIMES.map((value) => ({ value, label: TIME_NAMES[value] })),
    use: 'Your training card reminds you of it.',
  },
  size: {
    label: 'The workout size you finish',
    options: SIZE_KEYS.map((value) => ({ value, label: SIZES[value] })),
    use: 'It is marked for you on Today.',
  },
  day: {
    label: 'Your hardest day',
    options: WEEKDAYS_FROM_MONDAY.map((value) => ({ value, label: WEEKDAYS[value] })),
    use: 'That day starts small, and the Sunday letter may offer to keep it free.',
  },
  comeback: {
    label: 'What gets you going again',
    options: Object.entries(COMEBACK_TEXT).map(([value, label]) => ({
      value,
      label: label[0].toUpperCase() + label.slice(1),
    })),
    use: 'It is marked when you have been away a few days.',
  },
};

function factRow([key, { found, value }]) {
  const { label, options, use } = FACTS[key];
  const nameOf = (one) => options.find((option) => option.value === one)?.label;
  const { known = {}, size } = getProfile();
  const own = key === 'size' ? size : known[key];
  return html`
    <li class="fact">
      <p class="small muted">${label}</p>
      <h3>${value === null ? (own === 'none' ? 'Not used' : 'Still learning') : nameOf(value)}</h3>
      ${value !== null && html`<p>${use}</p>`}
      <label class="fact__fix">
        Is that right?
        <select id="fact-${key}" name="${key}" data-change="known:correct">
          ${selectOptions(
            [
              { value: 'auto', label: found === null ? 'Learn it from my log' : 'Yes, go by my log' },
              ...(found === null || key === 'size' ? [] : [{ value: 'none', label: 'No, that is not me' }]),
              ...options.map(({ value: one, label: name }) => ({
                value: one,
                label: `I say: ${name.toLowerCase()}`,
              })),
            ],
            own ?? 'auto',
          )}
        </select>
      </label>
    </li>
  `;
}

function runningTrial(trial) {
  const { name, detail } = TRIALS[trial.id];
  if (trial.isOver) {
    return html`
      <div class="panel" id="trial-result">
        <h3>${name}: how it went</h3>
        <p>${describeTrial(trial)}</p>
        <div class="cluster">
          <button type="button" class="button button--primary" data-action="trial:end" data-value="keep">
            Keep it
          </button>
          <button type="button" class="button" data-action="trial:end" data-value="drop">
            Go back to how it was
          </button>
        </div>
      </div>
    `;
  }
  return html`
    <div class="panel" id="trial-running">
      <h3>${name}</h3>
      <p>${detail}. Day ${trial.day} of ${TRIAL_DAYS}, ${trial.after} ${TRIALS[trial.id].counts} so far.</p>
      ${progressBar(trial.day / TRIAL_DAYS)}
      <button type="button" class="button button--link" data-action="trial:end" data-value="drop">
        Stop this trial
      </button>
    </div>
  `;
}

const trialChoice = () => html`
  <p>Try one thing for two weeks. Then see how it compares, and decide.</p>
  <div class="tap-list">
    ${TRIAL_KEYS.filter(
      (id) =>
        canTry(id) &&
        (id === 'walk' || getWeekGoal(getProfile()).total > 0) &&
        (id !== 'small' || doesLift(getProfile())),
    ).map(
      (id) => html`
        <button
          type="button"
          class="tap-list__item"
          id="trial-${id}"
          data-action="trial:start"
          data-value="${id}"
        >
          <b>${TRIALS[id].name}</b><span>${TRIALS[id].detail}</span>
        </button>
      `,
    )}
  </div>
`;

export const knownView = {
  tab: 'today',
  render() {
    const profile = getProfile();
    const facts = Object.entries(getMyFacts());
    const count = facts.filter(([, { value }]) => value !== null).length;
    const trial = getMyTrial();
    return html`
      <section class="hero">
        <div class="container container--narrow section">
          <h1>What I have learned about you${getName() && `, ${getName()}`}</h1>
          <p class="lead">
            ${count ? `${pluralize(count, 'thing')} so far. Correct anything that is wrong.` : 'I am still learning. Each day you log tells me a little more, or you can tell me yourself.'}
          </p>
        </div>
      </section>
      <div class="container--narrow today__rest">
        ${
          getWeekGoal(profile).total > 0 &&
          html`<section class="container section">
            <ul class="facts">
              ${facts.map(factRow)}
            </ul>
          </section>`
        }
        <section class="container section">
          <h2>Small trials</h2>
          ${trial ? runningTrial(trial) : trialChoice()}
        </section>
        <section class="container section">
          <h2>How should I talk to you?</h2>
          <div data-change="known:voice">
            ${choices(
              'voice',
              Object.entries(VOICES).map(([value, { name, detail }]) => ({ value, label: name, detail })),
              profile.voice ?? 'gentle',
              { large: true },
            )}
          </div>
          <h3>How much?</h3>
          ${segmented({
            id: 'chat',
            action: 'known:chat',
            options: Object.entries(CHATS).map(([value, label]) => ({ value, label })),
            selected: profile.chat ?? 'some',
            label: 'How much the coach says',
          })}
          <p class="small muted">
            This is for the screens. Phone notifications have their own settings under Days and reminders.
          </p>
        </section>
        <section class="container section cluster">
          <a href="#pattern">What gets in my way</a> <a href="#week">My week</a>
          <a href="#letter">Sunday letter</a>
        </section>
      </div>
    `;
  },
};

onChanges({
  'known:correct'({ name, value, id }) {
    correct(name, value);
    renderInPlace(id);
    showToast('Thank you. I go by that from now on.');
  },
  'known:voice'({ value, id }) {
    setVoice(value);
    renderInPlace(id);
  },
});

onActions({
  'known:chat'({ dataset }) {
    setChat(dataset.value);
    renderInPlace();
  },
  'trial:start'({ dataset }) {
    startTrial(dataset.value);
    renderInPlace(null);
    showToast('Started. It ends by itself in two weeks.');
  },
  'trial:end'({ dataset }) {
    endTrial(dataset.value === 'keep');
    renderInPlace(null);
    showToast(dataset.value === 'keep' ? 'Kept.' : 'Back to how it was.');
  },
});
