/** The programme as a plan: its parts with dates, how long it is, and the questions before losing weight. */
import { formatShortDate } from '../../content/format.js';
import { LENGTH_TEXT, PROGRAMMES, getPartText } from '../../content/lean.js';
import { addDays } from '../../domain/dates.js';
import { LENGTHS, canStartLean, getParts, getProgrammeFor } from '../../domain/lean.js';
import { getWhys } from '../../domain/steps.js';
import { getMyLeanWeek } from '../../services/coach.js';
import { getProfile } from '../../services/selectors.js';
import { html } from '../html.js';
import { choices } from './fields.js';

/** @param {{ id: string, weeks: number, since?: string, current?: string|null }} options Dates show once it has begun. */
export const partList = ({ id, weeks, since, current = null }) => html`
  <ol class="lean-parts">
    ${getParts(weeks).map(({ key, from, to }) => {
      const { name, words } = getPartText(id, key);
      const dates =
        since &&
        `, ${formatShortDate(addDays(since, (from - 1) * 7))} to ${formatShortDate(addDays(since, to * 7 - 1))}`;
      return html`
        <li aria-current="${key === current ? 'step' : 'false'}">
          <p class="small muted">Weeks ${from} to ${to}${dates}</p>
          <h3>${name}</h3>
          <p>${words}</p>
        </li>
      `;
    })}
  </ol>
`;

/** A quiet way in for people who have the goal and no programme yet. */
export function programmeInvite() {
  const profile = getProfile();
  const id = getProgrammeFor(getWhys(profile));
  if (!id || profile.prog || (id === 'lean' && !canStartLean(profile))) return null;
  return html`
    <section class="container section" id="programme-invite">
      <h2>${PROGRAMMES[id].name}</h2>
      <p>
        Turn your goal into a plan with a start and an end. 12 weeks is a good length to see progress, or pick
        8 or 24.
      </p>
      <p class="cluster"><a class="button" href="#lean">See the plan</a> <a href="#why">Why this works</a></p>
    </section>
  `;
}

/** The whole plan, on the screens where people look for one. */
export function programmePlan() {
  const lean = getMyLeanWeek();
  if (!lean) return null;
  const { id, weeks, week, part, isOver } = lean;
  return html`
    <section class="container section" id="programme-plan">
      <h2>Your ${weeks} weeks: ${PROGRAMMES[id].name.toLowerCase()}</h2>
      <p>
        ${isOver ? 'You made it to the end.' : `You are in week ${week}.`} Every part can bend when life does.
      </p>
      ${partList({ id, weeks, since: getProfile().prog.since, current: isOver ? null : part.key })}
      <p class="cluster">
        <a class="button" href="#lean">Open my programme</a> <a href="#why">Why this works</a>
      </p>
    </section>
  `;
}

export const lengthChoices = (selected, { withNone = false } = {}) =>
  choices(
    'progWeeks',
    [
      ...[12, ...LENGTHS.filter((weeks) => weeks !== 12)].map((weeks) => ({
        value: weeks,
        label: LENGTH_TEXT[weeks].name,
        detail: LENGTH_TEXT[weeks].detail,
      })),
      ...(withNone ? [{ value: 0, label: 'No programme', detail: 'Just my plan, with no end date' }] : []),
    ],
    selected,
    { large: true },
  );

const question = (name, title, [no, yes], answer) => html`
  <div class="question" role="group" aria-labelledby="${name}-title">
    <p id="${name}-title">${title}</p>
    ${choices(
      name,
      [
        { value: 'no', label: no },
        { value: 'yes', label: yes },
      ],
      answer,
      { large: true },
    )}
  </div>
`;

/** Asked before losing weight. The answers stay in memory and are never saved. */
export const safetyQuestions = (answers = {}) => html`
  ${question(
    'lean-not',
    'Is any of these true for you? You are pregnant or gave birth in the last six months. You are under 18. You are underweight. You have or had an eating disorder, or food and weight are on your mind a lot.',
    ['No, none of these', 'Yes, at least one'],
    answers.not,
  )}
  ${question(
    'lean-meds',
    'Do you take insulin, other diabetes tablets that can cause low blood sugar, or weight-loss injections?',
    ['No, I do not', 'Yes, I do'],
    answers.meds,
  )}
  ${
    answers.meds === 'yes' &&
    html`<label class="check-line">
      <input type="checkbox" name="lean-checked" id="lean-checked" ${answers.isChecked ? 'checked' : ''} />
      <span>My GP, pharmacist or care team knows I am losing weight, and agrees</span>
    </label>`
  }
  <p class="small muted">These two answers are used now and not saved.</p>
`;

export const readSafety = (form) => ({
  not: form.get('lean-not') ?? undefined,
  meds: form.get('lean-meds') ?? undefined,
  isChecked: form.has('lean-checked'),
});

/** What is still in the way of starting, or an empty string. A yes to the first is handled by the screen. */
export function getSafetyError({ not, meds, isChecked }) {
  if (!not || !meds) return 'Answer both questions first.';
  if (meds === 'yes' && !isChecked)
    return 'Check with your GP, pharmacist or care team first, as your dose may need to change. Tick the box once you have.';
  return '';
}

export const helpInstead = () => html`
  <p>Your GP, midwife or health visitor can help with food and weight in a way that is safe for you.</p>
  <p>
    If food or your weight is on your mind a lot, you do not have to sort it out alone.
    <a href="https://www.beateatingdisorders.org.uk/" target="_blank" rel="noopener noreferrer">Beat</a>
    supports anybody in the UK affected by an eating disorder, and your GP can help too.
  </p>
`;
