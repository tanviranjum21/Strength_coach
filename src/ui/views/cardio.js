/** Doing the cardio: one clock, what to do now, and one button. */
import { DIAL_NAMES, PHASE_TEXT, formatDial, nameCardio } from '../../content/cardio.js';
import { formatClock, pluralize } from '../../content/format.js';
import { countRunMinutes, getEasyMinutes, getRunClock, isRunning } from '../../domain/cardio.js';
import { getCardioCalories } from '../../services/body.js';
import {
  dropCardioRun,
  extendCardioRun,
  getCardioRun,
  pauseCardioRun,
  restoreCardioRun,
  resumeCardioRun,
  startCardioRun,
} from '../../services/cardio-run.js';
import { getSteps, logCardio } from '../../services/steps.js';
import { cardioCard, didTrain, getCardioEntry } from '../components/cardio-card.js';
import { progressBar } from '../components/fields.js';
import { button } from '../components/step-card.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { getCurrentView, navigate, render } from '../router.js';
import { allowSound, chime } from '../sound.js';
import { showToast } from '../toast.js';
import { celebrate } from './today.js';
import { hasFreshSummary } from './workout.js';

const MORE_MINUTES = 5;
const TICK_MS = 500;

/** There is something to show while it runs, or while it is still on today's list. */
export const canShowCardio = () =>
  Boolean(getCardioRun()) || getSteps().some(({ key, status }) => key === 'cardio' && status === 'open');

/** Fresh data must not redraw the clock, and the screen stays on. */
export const isCardioRunning = () => {
  const run = getCardioRun();
  return Boolean(run?.since) && !getRunClock(run, Date.now()).isOver;
};

const getClock = () => getRunClock(getCardioRun(), Date.now());

/** Paused and over are the two times to decide something. */
function controls(run, clock) {
  const minutes = countRunMinutes(clock);
  const save = (kind) => button('cardio:save', `Save ${pluralize(minutes, 'minute')}`, { kind });
  if (clock.isOver) {
    return html`${save('accent')}
      <div class="cluster">
        ${button('cardio:more', `${MORE_MINUTES} more minutes`, { kind: 'link' })}
        ${button('cardio:drop', 'Do not save', { kind: 'link' })}
      </div>`;
  }
  if (run.since) return button('cardio:pause', 'Pause or stop');
  return html`${button('cardio:resume', 'Carry on')}
    <div class="cluster">
      ${minutes > 0 && button('cardio:save', `Stop and save ${pluralize(minutes, 'minute')}`, { kind: 'link' })}
      ${button('cardio:drop', 'Do not save', { kind: 'link' })}
    </div>`;
}

/** The words change with the clock, so they are apart from the buttons. */
function words(run, clock) {
  const { type, set, min } = run.entry;
  const [title, detail] = run.since || clock.isOver ? PHASE_TEXT[clock.phase] : PHASE_TEXT.paused;
  const kcal = getCardioCalories({ ...run.entry, min: clock.elapsed / 60 });
  const feel = isRunning(type, set) ? 'You should manage a short sentence.' : 'You can talk, but not sing.';
  return html`
    <p class="cardio-run__time" role="timer">${formatClock(clock.isOver ? clock.elapsed : clock.left)}</p>
    ${progressBar(clock.elapsed / (min * 60))}
    <h2>${title}</h2>
    <p class="lead">${detail} ${clock.phase === 'steady' && run.since && feel}</p>
    <p class="small">${kcal > 0 && `About ${kcal} calories so far.`}</p>
  `;
}

const settings = ({ set = {} }) =>
  Object.entries(set)
    .map(([name, value]) => `${DIAL_NAMES[name]}: ${formatDial(name, value)}`)
    .join(', ');

export const cardioView = {
  tab: 'today',
  render() {
    const run = getCardioRun();
    if (!run) {
      return html`
        <section class="hero hero--today">
          <div class="container">
            <h1>Now cardio</h1>
            ${cardioCard()}
          </div>
        </section>
      `;
    }
    const clock = getClock();
    return html`
      <section class="hero hero--today">
        <div class="container cardio-run">
          <h1 tabindex="-1">${nameCardio(run.entry.type, run.entry.min)}</h1>
          <p>${settings(run.entry)}</p>
          <div id="cardio-run-words">${words(run, clock)}</div>
          <div id="cardio-run-controls">${controls(run, clock)}</div>
          ${
            isCardioRunning() &&
            html`<p class="small">The time goes on if you leave the app. Keep it open to hear the beeps.</p>`
          }
        </div>
      </section>
    `;
  },
};

let lastPhase = null;

/** Beeps when it is time to go faster, to slow down, and to stop. */
function tick() {
  const run = getCardioRun();
  if (!run) return (lastPhase = null);
  const { phase } = getClock();
  const isNew = lastPhase !== null && phase !== lastPhase;
  lastPhase = phase;
  if (isNew && run.since) chime();
  const line = $('#cardio-run-words');
  if (getCurrentView() !== 'cardio' || !line) return;
  if (isNew && phase === 'over') return render();
  const text = String(words(run, getClock()));
  if (line.innerHTML !== text) line.innerHTML = text;
}

export const startCardioClock = () => setInterval(tick, TICK_MS);

function redraw(id) {
  render();
  document.getElementById(id)?.focus({ preventScroll: true });
}

onActions({
  'cardio:start'() {
    const entry = getCardioEntry();
    if (!(entry.min >= 1 && entry.min <= 1000)) return showToast('Enter the minutes, from 1 to 1000.');
    allowSound();
    startCardioRun(entry, getEasyMinutes(entry.min, didTrain()));
    lastPhase = null;
    navigate('cardio');
  },
  'cardio:open': () => navigate('cardio'),
  'cardio:pause'() {
    pauseCardioRun();
    redraw('cardio-resume');
  },
  'cardio:resume'() {
    allowSound();
    resumeCardioRun();
    redraw('cardio-pause');
  },
  'cardio:more'() {
    allowSound();
    extendCardioRun(MORE_MINUTES);
    lastPhase = null;
    redraw('cardio-pause');
  },
  /** After a workout, what was lifted comes next. It was passed over on the way here. */
  'cardio:save'() {
    const entry = { ...getCardioRun().entry, min: countRunMinutes(getClock()) };
    dropCardioRun();
    const undo = logCardio(entry);
    navigate(hasFreshSummary() ? 'summary' : 'today');
    celebrate(undo, getCardioCalories(entry));
  },
  'cardio:drop'() {
    pauseCardioRun();
    const run = getCardioRun();
    dropCardioRun();
    navigate('today');
    showToast('Not saved.', () => {
      restoreCardioRun(run);
      navigate('cardio');
    });
  },
});
