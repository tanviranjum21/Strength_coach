/** Yoga and pelvic floor training: today's session first, and everything else a tap away. */
import { formatNumber, pluralize } from '../../content/format.js';
import { POSE_TEXT } from '../../content/poses.js';
import {
  HOW_TO_FIND,
  PELVIC_HELP_NOTE,
  PELVIC_RULES,
  PELVIC_TIPS,
  POSITIONS,
  PROGRAMME_TEXT,
  REASONS,
  RELAX_NOTE,
  SEXES,
  YOGA_STOP_NOTE,
} from '../../content/practice.js';
import { getHoldReason } from '../../domain/health.js';
import { POSES } from '../../domain/poses.js';
import {
  PELVIC_ROUNDS_A_DAY,
  YOGA_MINUTES,
  buildFlow,
  countPelvicRounds,
  getFlowSeconds,
  getPelvicSteps,
  getProgrammes,
  getStepsSeconds,
  isWaitingForTeam,
} from '../../domain/practice.js';
import { getDraft, setDraft } from '../../services/drafts.js';
import { getCare, getPelvic, getSuggestion, getYogaMinutesThisWeek } from '../../services/practice.js';
import { getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { careForm, isAskingCare, stageNotice } from '../components/care.js';
import { segmented } from '../components/fields.js';
import { drawFigure } from '../components/figure.js';
import { fold } from '../components/fold.js';
import { checkList, holdNotice } from '../components/health.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { render, renderInPlace } from '../router.js';

let tab = null;
/** Picked in place of today's suggestion. */
let chosenProgramme = null;

const getMinutes = () => getDraft('yoga-minutes') ?? 10;

export function getChosenFlow() {
  const profile = getProfile();
  const offered = getProgrammes(profile);
  const suggestion = getSuggestion();
  const isChosen = offered.includes(chosenProgramme);
  const id = isChosen ? chosenProgramme : suggestion.id;
  return {
    id,
    reason: isChosen && id !== suggestion.id ? null : suggestion.reason,
    flow: buildFlow(id, getMinutes(), profile),
  };
}

/** Pelvic floor comes first for people who only asked for that. */
function getTab() {
  const aims = getCare().aims ?? [];
  const isPelvicFirst = aims.length > 0 && aims.every((aim) => ['leaks', 'erect'].includes(aim));
  return tab ?? (isPelvicFirst ? 'pelvic' : 'yoga');
}

const poseRow = ({ id, seconds }) => {
  const { name, how, easier, movement, muscles } = POSE_TEXT[id];
  return html`
    <li class="pose-row">
      <svg class="stage" viewBox="0 0 240 160" aria-hidden="true">${drawFigure(movement, muscles, 1)}</svg>
      <div>
        <h3>${name}</h3>
        <p class="small muted">${seconds} s${POSES[id].sides && ' on each side'}</p>
      </div>
      <p>${how} <span class="muted">Easier: ${easier[0].toLowerCase()}${easier.slice(1)}</span></p>
    </li>
  `;
};

function yogaTab(profile) {
  const { id, reason, flow } = getChosenFlow();
  const { name, detail } = PROGRAMME_TEXT[id];
  const others = getProgrammes(profile).filter((other) => other !== id);
  const minutes = getYogaMinutesThisWeek();
  return html`
    <section class="container section">
      <p class="muted">${reason ? REASONS[reason] : 'Your choice'}</p>
      <h2 class="heading-large" id="programme">${name}</h2>
      <p class="lead">${detail}</p>
      ${segmented({
        id: 'yoga-minutes',
        action: 'yoga:minutes',
        options: YOGA_MINUTES.map((value) => ({ value, label: `${value} min` })),
        selected: getMinutes(),
        label: 'How long',
        isTabs: true,
      })}
      <button
        type="button"
        class="button button--primary button--large button--wide yoga__start"
        data-action="practice:yoga"
      >
        Start, ${pluralize(flow.length, 'pose')}
      </button>
      <p class="small muted">
        About ${Math.round(getFlowSeconds(flow) / 60)} minutes.
        ${minutes > 0 && `${formatNumber(minutes)} minutes of yoga this week.`}
      </p>
    </section>
    <div class="container folds">
      ${fold({
        id: 'poses',
        title: 'What is in it',
        note: pluralize(flow.length, 'pose'),
        body: html`<p>${YOGA_STOP_NOTE}</p>
          <ul>
            ${flow.map(poseRow)}
          </ul>`,
      })}
      ${
        others.length > 0 &&
        fold({
          id: 'programmes',
          title: 'Other programmes',
          note: others.length,
          body: html`<ul class="list">
            ${others.map(
              (other) => html`
                <li class="step">
                  <div>
                    <h3>${PROGRAMME_TEXT[other].name}</h3>
                    <p class="muted">${PROGRAMME_TEXT[other].detail}</p>
                  </div>
                  <button
                    type="button"
                    class="button"
                    data-action="yoga:choose"
                    data-value="${other}"
                    aria-label="Choose ${PROGRAMME_TEXT[other].name}"
                  >
                    Choose
                  </button>
                </li>
              `,
            )}
          </ul>`,
        })
      }
    </div>
  `;
}

function pelvicTab({ care }) {
  const plan = getPelvic();
  const rounds = countPelvicRounds(state.practice, today());
  const isRelax = plan.mode === 'relax';
  const isEnough = rounds >= PELVIC_ROUNDS_A_DAY;
  const minutes = Math.max(1, Math.round(getStepsSeconds(getPelvicSteps(plan)) / 60));
  const tips = [...(care.aims ?? []), care.stage].map((key) => PELVIC_TIPS[key]).filter(Boolean);
  return html`
    <section class="container section">
      <p class="muted">${isRelax ? RELAX_NOTE.title : `Level ${plan.level} of 4`}</p>
      <h2 class="heading-large">${isRelax ? 'Pelvic floor breathing' : 'Pelvic floor (Kegels)'}</h2>
      ${
        isRelax
          ? html`<p>${RELAX_NOTE.body}</p>`
          : html`
              <p class="lead">
                Hold ${plan.hold} s, ${plan.reps} times, then ${plan.quick} quick squeezes.
                ${POSITIONS[plan.position]}.
              </p>
            `
      }
      <ol class="rounds" aria-label="${rounds} of ${PELVIC_ROUNDS_A_DAY} rounds done today">
        ${Array.from(
          { length: PELVIC_ROUNDS_A_DAY },
          (_, i) => html`<li class="${i < rounds ? 'is-done' : ''}"></li>`,
        )}
        <li class="rounds__text">${Math.min(rounds, PELVIC_ROUNDS_A_DAY)} of ${PELVIC_ROUNDS_A_DAY} today</li>
      </ol>
      ${
        isEnough
          ? html`<p><b>Three rounds is enough for today.</b> The muscles need rest to get stronger.</p>`
          : html`
              <button
                type="button"
                class="button button--primary button--large button--wide yoga__start"
                data-action="practice:pelvic"
              >
                Start, about ${pluralize(minutes, 'minute')}
              </button>
            `
      }
      ${tips.map((tip) => html`<p>${tip}</p>`)}
      ${
        !isRelax &&
        plan.daysToNext > 0 &&
        html`<p class="small muted">
          The next level opens after ${pluralize(plan.daysToNext, 'more day')} of practice.
        </p>`
      }
    </section>
    ${
      !isRelax &&
      html`
        <div class="container folds">
          ${fold({
            id: 'find',
            title: 'Find the right muscles',
            note: 'First time',
            body: checkList(HOW_TO_FIND[care.sex]),
          })}
          ${fold({
            id: 'rules',
            title: 'Do it well',
            note: `${PELVIC_RULES.length} rules`,
            body: html`${checkList(PELVIC_RULES)}
              <p>${PELVIC_HELP_NOTE}</p>`,
          })}
        </div>
      `
    }
  `;
}

export const yogaView = {
  tab: 'yoga',
  render() {
    if (isAskingCare()) return careForm();
    const profile = getProfile();
    const { care } = profile;
    const isOpen = !getHoldReason(profile) && !isWaitingForTeam(care);
    const current = getTab();
    return html`
      <h1 class="visually-hidden">Yoga and Kegels</h1>
      ${holdNotice(profile)} ${stageNotice()}
      ${
        isOpen &&
        html`
          <div class="container tabs-row">
            ${segmented({
              id: 'yoga-tab',
              action: 'yoga:tab',
              options: [
                { value: 'yoga', label: 'Yoga' },
                { value: 'pelvic', label: 'Kegels' },
              ],
              selected: current,
              label: 'Yoga or Kegels',
              isTabs: true,
            })}
          </div>
          ${current === 'yoga' ? yogaTab(profile) : pelvicTab(profile)}
        `
      }
      <section class="container section">
        <p class="cluster cluster--apart small">
          <span class="muted">Showing: ${SEXES[care.sex].name.toLowerCase()}</span>
          <button type="button" class="button button--link" data-action="care:edit">Change my answers</button>
        </p>
      </section>
    `;
  },
};

onActions({
  'yoga:tab'({ id, dataset }) {
    tab = dataset.value;
    renderInPlace(id);
  },
  'yoga:minutes'({ id, dataset }) {
    setDraft('yoga-minutes', Number(dataset.value));
    renderInPlace(id);
  },
  'yoga:choose'({ dataset }) {
    chosenProgramme = dataset.value;
    render();
    window.scrollTo(0, 0);
  },
});
