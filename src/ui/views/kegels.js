/** Kegels: see the movement, do a round, and find out how it builds up. */
import { pluralize } from '../../content/format.js';
import { POSITION_MOVEMENTS } from '../../content/poses.js';
import {
  ACHE_NOTE,
  HOW_TO_FIND,
  PELVIC_HELP_NOTE,
  PELVIC_RULES,
  PELVIC_TIPS,
  POSITIONS,
  RELAX_NOTE,
} from '../../content/practice.js';
import {
  ERECTION_CHECK,
  FOCUS_TEXT,
  KEGEL_TEXT,
  PLAN_PHASES,
  getKegelTips,
  needsErectionCheck,
} from '../../content/kegels.js';
import { KEGELS, getKegelNeeds, getKegelSteps, getKegelsFor } from '../../domain/kegels.js';
import { getHoldReason } from '../../domain/health.js';
import {
  countPelvicRounds,
  getPelvicLevels,
  getStepsSeconds,
  isWaitingForTeam,
} from '../../domain/practice.js';
import { getCare, getPelvic, saveCare } from '../../services/practice.js';
import { getProfile, today } from '../../services/selectors.js';
import { state } from '../../services/store.js';
import { careForm, careSummary, isAskingCare, stageNotice } from '../components/care.js';
import { drawFigure } from '../components/figure.js';
import { fold } from '../components/fold.js';
import { checkList, holdNotice } from '../components/health.js';
import { kegelDemo, moveThumbnail, playKegelDemo } from '../components/kegel-demo.js';
import { milestones, openKegelGuide } from '../components/kegel-guide.js';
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

const levelRow = (level, i, current) => html`
  <li class="pose-row">
    <svg class="stage" viewBox="0 0 240 160" aria-hidden="true">
      ${drawFigure(POSITION_MOVEMENTS[level.position], [], 1)}
    </svg>
    <div>
      <h3>${PLAN_PHASES[i].name}</h3>
      <p class="small muted">${PLAN_PHASES[i].weeks}${i + 1 === current && html`, <b>you are here</b>`}</p>
    </div>
    <p>
      ${PLAN_PHASES[i].goal}
      <span class="small muted">
        ${POSITIONS[level.position]}. Hold ${level.hold}${level.grows && ` to ${level.grows.hold}`} s,
        ${level.reps} times, and ${level.quick} quick.
      </span>
    </p>
  </li>
`;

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
    <p class="small muted">The third exercise changes every round.</p>
  `;
}

function kegelRound(profile) {
  const { care } = profile;
  const plan = getPelvic();
  const isRelax = plan.mode === 'relax';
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
                  ${PLAN_PHASES[plan.level - 1].name}, ${PLAN_PHASES[plan.level - 1].weeks.toLowerCase()}.
                  ${focus && `Your focus is ${focus}.`}
                </p>
              `
        }
        ${roundsToday(plan)}
        <ul class="kegel-list" id="kegel-round">
          ${plan.moves.map((id) => moveRow(id, dose(id, plan)))}
        </ul>
        ${startButton(plan)}
      </div>
      <div>${kegelDemo(plan.moves[0], care.sex)}</div>
    </section>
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
            id: 'achieve',
            title: 'What you can achieve',
            note: 'Week by week',
            body: milestones(care),
          })}
          ${fold({
            id: 'levels',
            title: 'Your 12-week plan',
            note: PLAN_PHASES[plan.level - 1].name,
            body: html`
              <ul>
                ${getPelvicLevels(profile).map((level, i) => levelRow(level, i, plan.level))}
              </ul>
              ${
                plan.daysToNext > 0 &&
                html`<p>The next part opens after ${pluralize(plan.daysToNext, 'more day')} of practice.</p>`
              }
            `,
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
