/** Yoga: today's session first, and everything else a tap away. */
import { formatNumber, pluralize } from '../../content/format.js';
import { POSE_TEXT } from '../../content/poses.js';
import { PROGRAMME_TEXT, REASONS, YOGA_STOP_NOTE } from '../../content/practice.js';
import { getHoldReason } from '../../domain/health.js';
import { POSES } from '../../domain/poses.js';
import {
  YOGA_MINUTES,
  buildFlow,
  getFlowSeconds,
  getProgrammes,
  isWaitingForTeam,
} from '../../domain/practice.js';
import { getWeekGoal, mayNeedKegels } from '../../domain/training.js';
import { getDraft, setDraft } from '../../services/drafts.js';
import { getSuggestion, getYogaMinutesThisWeek } from '../../services/practice.js';
import { getProfile } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { getYogaDatesThisWeek } from '../../services/training.js';
import { careForm, careSummary, isAskingCare, stageNotice } from '../components/care.js';
import { segmented } from '../components/fields.js';
import { drawFigure } from '../components/figure.js';
import { ownPlanInvite } from '../components/own-plan-invite.js';
import { posePreview, playPosePreview } from '../components/pose-preview.js';
import { rounds } from '../components/rounds.js';
import { fold, foldLink } from '../components/fold.js';
import { holdNotice } from '../components/health.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { render, renderInPlace } from '../router.js';

const LIGHT_PROGRAMME = 'sleep';

/** Picked in place of today's suggestion. */
let chosenProgramme = null;

const getMinutes = () => getDraft('yoga-minutes') ?? 10;

/** Five slow minutes, for a tired or rough day. */
export function chooseLightYoga() {
  chosenProgramme = LIGHT_PROGRAMME;
  setDraft('yoga-minutes', 5);
}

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

function todaysYoga(profile) {
  const { id, reason, flow } = getChosenFlow();
  const { name, detail } = PROGRAMME_TEXT[id];
  const others = getProgrammes(profile).filter((other) => other !== id);
  const minutes = getYogaMinutesThisWeek();
  const goal = getWeekGoal(profile);
  const done = getYogaDatesThisWeek().length;
  return html`
    <section class="container section practice-top">
      <div>${posePreview(flow)}</div>
      <div>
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
        ${goal.yoga > 0 && rounds(Math.min(done, goal.yoga), goal.yoga, 'this week')}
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
      </div>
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
      ${
        mayNeedKegels(profile, state.practice) &&
        foldLink({ href: '#kegels', title: 'Do you need Kegels?', note: 'They can help at your stage' })
      }
    </div>
  `;
}

export const yogaView = {
  render() {
    if (isAskingCare('yoga')) return careForm('yoga');
    const profile = getProfile();
    const isOpen = !getHoldReason(profile) && !isWaitingForTeam(profile.care);
    return html`
      <h1 class="visually-hidden">Yoga</h1>
      ${holdNotice(profile)} ${stageNotice()} ${isOpen && todaysYoga(profile)} ${careSummary()}
      ${isOpen && html`<div class="container">${ownPlanInvite({ isQuiet: true })}</div>`}
    `;
  },
  mount: playPosePreview,
};

onActions({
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
