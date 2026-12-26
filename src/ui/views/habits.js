/** The small things somebody does every day: which ones, when, and their own. */
import { CUES, HABIT_TEXT } from '../../content/steps.js';
import { MOST_HABITS, MOST_OWN, isAboutLastNight, rankHabits } from '../../domain/steps.js';
import { getHabitKeys } from '../../domain/steps.js';
import { getProfile } from '../../services/selectors.js';
import {
  addOwnHabit,
  getTimes,
  removeOwnHabit,
  setCue,
  setHabitTime,
  toggleHabit,
} from '../../services/steps.js';
import { selectOptions } from '../components/fields.js';
import { onActions, onChanges, onForms } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const CUE_OPTIONS = [
  { value: '', label: 'Any time' },
  ...Object.entries(CUES).map(([value, label]) => ({ value, label })),
];
const TIME_FIELDS = { bed: ['bedAt', 'In bed by'], up: ['upAt', 'Up by'] };

function settings(key) {
  const field = TIME_FIELDS[key];
  if (field) {
    return html`
      <label class="habit-row__setting">
        ${field[1]}
        <input
          class="input--short"
          type="time"
          id="habit-${field[0]}"
          name="${field[0]}"
          value="${getTimes()[field[0]]}"
          data-change="habits:time"
        />
      </label>
    `;
  }
  if (isAboutLastNight(key)) return null;
  return html`
    <label class="habit-row__setting">
      I do it
      <select id="cue-${key}" name="${key}" data-change="habits:cue">
        ${selectOptions(CUE_OPTIONS, getProfile().cues?.[key] ?? '')}
      </select>
    </label>
  `;
}

const row = (key, name, isOn, isOwn) => html`
  <li class="habit-row">
    <label class="check-line">
      <input
        type="checkbox"
        id="habit-${key}"
        value="${key}"
        data-change="habits:toggle"
        ${isOn ? 'checked' : ''}
      />
      <span>${name}</span>
    </label>
    ${isOn && settings(key)}
    ${
      isOwn &&
      html`<button type="button" class="button button--link" data-action="habits:remove" data-value="${key}">
        Remove<span class="visually-hidden"> ${name}</span>
      </button>`
    }
  </li>
`;

export const habitsView = {
  tab: 'today',
  render() {
    const profile = getProfile();
    const chosen = getHabitKeys(profile);
    const own = profile.own ?? [];
    return html`
      <section class="hero">
        <div class="container container--narrow section">
          <h1>My habits</h1>
          <p class="lead">
            Pick what you want to do, up to ${MOST_HABITS}. Tie each one to something you already do, and it
            is easier to remember.
          </p>
        </div>
      </section>
      <div class="container--narrow today__rest">
        <section class="container section">
          <ul class="habit-rows">
            ${rankHabits(profile).map((key) => row(key, HABIT_TEXT[key].name, chosen.includes(key), false))}
            ${own.map(({ id, name }) => row(id, name, chosen.includes(id), true))}
          </ul>
        </section>
        ${
          own.length < MOST_OWN &&
          html`<section class="container section">
            <h2>Add my own</h2>
            <form class="stack" data-form="own-habit">
              <label class="field">
                Something small that takes a few minutes
                <input
                  id="own-name"
                  name="name"
                  maxlength="40"
                  required
                  placeholder="Read two pages"
                  autocomplete="off"
                />
              </label>
              <button class="button button--primary">Add it</button>
            </form>
          </section>`
        }
        <section class="container section"><a href="#today">Back to Today</a></section>
      </div>
    `;
  },
};

onChanges({
  'habits:toggle'(input) {
    const problem = toggleHabit(input.value, input.checked);
    renderInPlace(input.id);
    if (problem === 'many') showToast(`${MOST_HABITS} is the most. Take one off first.`);
    if (problem === 'last') showToast('Keep at least one.');
  },
  'habits:cue': ({ name, value }) => setCue(name, value),
  'habits:time': ({ name, value }) => value && setHabitTime(name, value),
});

onForms({
  'own-habit'(form) {
    const name = form.elements.name.value.trim();
    if (!name) return;
    const isOn = addOwnHabit(name);
    renderInPlace(null);
    showToast(
      isOn ? 'Added. It is on Today.' : `Added. Take one off to start it: ${MOST_HABITS} is the most.`,
    );
  },
});

onActions({
  'habits:remove'({ dataset }) {
    const undo = removeOwnHabit(dataset.value);
    renderInPlace(null);
    if (!undo) return showToast('Keep at least one.');
    showToast('Removed.', () => {
      undo();
      renderInPlace();
    });
  },
});
