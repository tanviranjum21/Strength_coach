/** Kegels: see the movement, do a round, and find out how it builds up. */
import { pluralize } from '../../content/format.js';
import {
  ACHE_NOTE,
  HOW_TO_FIND,
  PELVIC_HELP_NOTE,
  PELVIC_RULES,
  PELVIC_TIPS,
  RELAX_NOTE,
} from '../../content/practice.js';
import {
  ERECTION_CHECK,
  FOCUS_TEXT,
  KEGEL_TEXT,
  PLAN_PHASES,
  getKegelTips,
  getMilestones,
  needsErectionCheck,
} from '../../content/kegels.js';
import {
  KEGELS,
  getKegelNeeds,
  getKegelSteps,
  getKegelsFor,
  getNextMilestone,
  getRoutine,
  getRoutineSteps,
} from '../../domain/kegels.js';
import { getHoldReason } from '../../domain/health.js';
import { countPelvicRounds, getStepsSeconds, isWaitingForTeam } from '../../domain/practice.js';
import { getCare, getPelvic, saveCare } from '../../services/practice.js';
import { getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { careForm, careSummary, isAskingCare, stageNotice } from '../components/care.js';
import { progressBar } from '../components/fields.js';
import { fold } from '../components/fold.js';
import { checkList, holdNotice } from '../components/health.js';
import { kegelDemo, moveThumbnail, playKegelDemo } from '../components/kegel-demo.js';
import { milestoneCard, milestones, openKegelGuide } from '../components/kegel-guide.js';
import { rounds } from '../components/rounds.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { navigate, render } from '../router.js';
import { showToast } from '../toast.js';

function roundsToday(plan) {
  const done = Math.min(countPelvicRounds(state.practice, today()), plan.rounds);
  return html`
    ${rounds(done, plan.rounds, 'today')}
    ${
      done >= plan.rounds &&
      html`<p><b>That is enough for today.</b> The muscles need rest to get stronger.</p>`
    }
  `;
}

function startButton(plan) {
  if (countPelvicRounds(state.practice, today()) >= plan.rounds) return null;
  const minutes = Math.max(1, Math.round(getStepsSeconds(getKegelSteps(plan)) / 60));
  return html`
    <button
      type="button"
      class="button button--primary button--large button--wide yoga__start"
      data-action="practice:pelvic"
    >
      Start, about ${pluralize(minutes, 'minute')}
    </button>
  `;
}

const moveRow = (id, note) => html`
  <li>
    <button type="button" class="kegel-row" data-action="kegels:guide" data-id="${id}">
      ${moveThumbnail(id)}
      <span><b>${KEGEL_TEXT[id].name}</b><span class="small muted">${note}</span></span>
      <span class="kegel-row__how">How to</span>
    </button>
  </li>
`;

/** People from before these questions keep their plan, and are asked once. */
const betterFitOffer = () =>
  !getCare().age &&
  html`
    <section class="container section">
      <div class="panel" id="kegel-offer">
        <h2>Make this plan yours</h2>
        <p>Your age and what you notice now decide which exercises you get.</p>
        <button type="button" class="button button--primary" data-action="care:edit">
          Answer a few questions
        </button>
      </div>
    </section>
  `;

function dose(id, plan) {
  const reps = KEGELS[id].reps(plan);
  if (id === 'long') return `Hold ${plan.hold} s, ${reps} times`;
  return id === 'relax' ? pluralize(plan.mode === 'relax' ? 12 : reps, 'slow breath') : `${reps} times`;
}

function allMoves(profile, { level }) {
  return html`
    <ul class="kegel-list">
      ${getKegelsFor(profile).map((id) =>
        moveRow(
          id,
          KEGELS[id].fromLevel > level
            ? `Joins in: ${PLAN_PHASES[KEGELS[id].fromLevel - 1].weeks.toLowerCase()}`
            : KEGEL_TEXT[id].helps,
        ),
      )}
    </ul>
    <p class="small muted">One exercise in the middle changes every round.</p>
  `;
}

const nextMilestone = (care, next) =>
  next &&
  html`
    <section class="container section">
      <div class="panel" id="next-milestone">
        <p class="cluster cluster--apart small">
          <b>Next milestone</b><span>${next.days} of ${pluralize(next.to, 'day')}</span>
        </p>
        ${progressBar(next.share)}
        <div class="kegel-path">${milestoneCard(getMilestones(care)[next.index])}</div>
      </div>
    </section>
  `;

/** The longer session, with a release after every strong part. */
function routinePanel(profile, plan) {
  const routine = getRoutine(profile);
  if (!routine.length) return null;
  const minutes = Math.round(getStepsSeconds(getRoutineSteps(profile)) / 60);
  const isEnough = countPelvicRounds(state.practice, today()) >= plan.rounds;
  const ids = [...new Set(routine.map(({ move }) => move))];
  return html`
    <section class="container section" id="kegel-routine">
      <h2>Full routine</h2>
      <p>
        Breathwork, then strength and release in turns. About ${minutes} minutes, and it counts as a round.
        Start it only if you can let go fully in the Reverse Kegel.
      </p>
      ${
        !isEnough &&
        html`<button type="button" class="button button--large" data-action="practice:routine">
          Start the routine
        </button>`
      }
      ${fold({
        id: 'routine',
        title: 'What is in it',
        note: pluralize(ids.length, 'exercise'),
        body: html`<ul class="kegel-list">
          ${ids.map((id) => moveRow(id, KEGEL_TEXT[id].short))}
        </ul>`,
      })}
    </section>
  `;
}

function kegelRound(profile) {
  const { care } = profile;
  const plan = getPelvic();
  const isRelax = plan.mode === 'relax';
  const next = isRelax ? null : getNextMilestone(plan.days);
  const note = plan.isResting ? ACHE_NOTE : RELAX_NOTE;
  const focus = getKegelNeeds(care).map((need) => FOCUS_TEXT[need])[0];
  const tips = [
    ...(isRelax ? [] : getKegelTips(care)),
    ...[...(care.aims ?? []), care.stage].map((key) => PELVIC_TIPS[key]).filter(Boolean),
  ];
  return html`
    ${betterFitOffer()}
    <section class="container section practice-top">
      <div>
        <h1 class="heading-large">${isRelax ? 'Pelvic floor breathing' : 'Kegels'}</h1>
        ${
          isRelax
            ? html`<p id="relax-note"><b>${note.title}.</b> ${note.body}</p>`
            : html`
                <p class="lead" id="kegel-plan">
                  Milestone ${Math.min((next?.index ?? 5) + 1, 6)} of 6. ${focus && `Your focus is ${focus}.`}
                </p>
              `
        }
        ${roundsToday(plan)}
        <ul class="kegel-list" id="kegel-round">
          ${plan.moves.map((id) => moveRow(id, dose(id, plan)))}
        </ul>
        ${startButton(plan)}
      </div>
      <div>${kegelDemo(isRelax ? 'relax' : 'long', care.sex)}</div>
    </section>
    ${!isRelax && html`${nextMilestone(care, next)} ${routinePanel(profile, plan)}`}
    ${
      needsErectionCheck(care) &&
      html`
        <section class="container section">
          <div class="panel" id="erection-check">
            <h2>${ERECTION_CHECK.title}</h2>
            <p>${ERECTION_CHECK.body}</p>
          </div>
        </section>
      `
    }
    <div class="container folds">
      ${
        !isRelax &&
        html`
          ${fold({
            id: 'find',
            title: 'Find the right muscles',
            note: 'First time',
            body: checkList(HOW_TO_FIND[care.sex]),
          })}
          ${fold({
            id: 'moves',
            title: 'All exercises',
            note: `${getKegelsFor(profile).length} to learn`,
            body: allMoves(profile, plan),
          })}
          ${fold({
            id: 'path',
            title: 'All milestones',
            note: `${pluralize(plan.days, 'day')} done`,
            body: milestones(care, plan.days),
          })}
          ${fold({
            id: 'rules',
            title: 'Do it well',
            note: `${PELVIC_RULES.length} rules`,
            body: html`${checkList(PELVIC_RULES)}
              <p>${PELVIC_HELP_NOTE}</p>`,
          })}
        `
      }
      ${tips.length > 0 && fold({ id: 'kegel-tips', title: 'For you', note: pluralize(tips.length, 'tip'), body: checkList(tips) })}
    </div>
  `;
}

export const kegelsView = {
  render() {
    if (isAskingCare('kegels')) return careForm('kegels');
    const profile = getProfile();
    const isOpen = !getHoldReason(profile) && !isWaitingForTeam(profile.care);
    return html`
      ${holdNotice(profile)} ${stageNotice()}
      ${isOpen ? kegelRound(profile) : html`<h1 class="visually-hidden">Kegels</h1>`} ${careSummary()}
      <p class="container">
        <button type="button" class="button button--link" data-action="kegels:stop">
          I no longer need Kegels
        </button>
      </p>
    `;
  },
  mount: playKegelDemo,
};

onActions({
  'kegels:guide': ({ dataset }) => openKegelGuide(dataset.id, getCare().sex),
  'kegels:stop'() {
    const undo = saveCare({ ...getCare(), kegels: false });
    navigate('today');
    showToast('Kegels are off your screens. The menu brings them back.', () => {
      undo();
      render();
    });
  },
});
