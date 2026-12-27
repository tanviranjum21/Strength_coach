/** The player: one pose or one squeeze at a time, with nothing else on the screen. */
import { formatClock, pluralize } from '../../content/format.js';
import { KEGEL_TEXT, getMilestones } from '../../content/kegels.js';
import { POSE_TEXT, POSITION_MOVEMENTS } from '../../content/poses.js';
import { PELVIC_NAMES, PHASES, POSITIONS, PROGRAMME_TEXT, describePractice } from '../../content/practice.js';
import {
  KEGELS,
  MILESTONE_DAYS,
  getKegelSteps,
  getNextMilestone,
  getRoutineSteps,
} from '../../domain/kegels.js';
import { countPelvicRounds, getStepsSeconds, getYogaSteps, needsSugarNearby } from '../../domain/practice.js';
import { getWeekGoal } from '../../domain/training.js';
import { getPelvic, logPractice, ratePractice } from '../../services/practice.js';
import { markKept } from '../../services/steps.js';
import { state } from '../../services/store.js';
import { getProfile, today } from '../../services/selectors.js';
import { getYogaDatesThisWeek } from '../../services/training.js';
import { progressBar } from '../components/fields.js';
import { drawFigure } from '../components/figure.js';
import { drawKegelMove, drawKegelStart } from '../components/kegel-demo.js';
import { pelvisKey } from '../components/pelvis.js';
import { rounds } from '../components/rounds.js';
import { icon } from '../components/icons.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { getCurrentView, navigate, render } from '../router.js';
import { allowSound, buzz, chime, shortBeep } from '../sound.js';
import { canSpeak, hush, isVoiceOn, setVoice, speak } from '../voice.js';
import { showToast } from '../toast.js';
import { nextStepButton } from './today.js';
import { getChosenFlow } from './yoga.js';

const TICK_MS = 200;
const BREATH_SECONDS = 4;
/** While a pose is announced, the figure waits, then moves into it. */
const MOVE_AFTER_SECONDS = 2;
const MOVE_SECONDS = 3;
/** Less than this share of the session is not logged. */
const ENOUGH = 0.5;

const wantsStillness = matchMedia('(prefers-reduced-motion: reduce)');
/** The parts that ask for something. Letting go stays silent. */
const BUZZES = new Set([
  'squeeze',
  'quick',
  'half',
  'brace',
  'up1',
  'up2',
  'up3',
  'bridge-up',
  'rise',
  'press',
  'breath-lift',
  'knee-in',
  'knees-in',
  'drive-up',
  'squat-up',
  'walk-squeeze',
  'in',
]);
const ease = (share) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, share)))) / 2;

/**
 * The session on screen, or null.
 * `time` is seconds into the step, and `active` seconds of the whole session, without pauses.
 */
let run = null;
let timer = 0;
let lastTick = 0;
let frame = 0;

export const isPractising = () => run !== null;
/** Fresh data must not redraw the player. */
export const isPlaying = () => Boolean(run && !run.savedKey);

function start(details) {
  allowSound();
  run = { index: 0, time: 0, active: 0, isPaused: false, savedKey: null, ...details };
  run.total = getStepsSeconds(run.steps);
  navigate('practice');
  resume();
  announce();
}

function resume() {
  run.isPaused = false;
  lastTick = Date.now();
  clearInterval(timer);
  timer = setInterval(tick, TICK_MS);
}

function pause() {
  run.isPaused = true;
  hush();
  clearInterval(timer);
}

export function stopPractice() {
  hush();
  clearInterval(timer);
  run = null;
}

/** Pelvic floor rounds only buzz, so they can be done anywhere without anyone hearing. */
function signal({ type }) {
  if (run.kind === 'pelvic') return BUZZES.has(type) ? buzz() : undefined;
  if (type === 'hold') shortBeep();
  else announce();
}

/** Only yoga is read aloud. Pelvic floor rounds stay private. */
function announce() {
  if (run.kind !== 'yoga') return;
  const { title, detail, count } = getWords(run.steps[run.index]);
  speak([title, count, detail].filter(Boolean).join('. '));
}

function finish() {
  hush();
  clearInterval(timer);
  const { home } = run;
  if (run.active < run.total * ENOUGH) {
    stopPractice();
    navigate(home);
    return showToast('Ended early, so it was not logged.');
  }
  if (run.kind === 'yoga') chime();
  else buzz(2);
  run.savedKey = logPractice({ kind: run.kind, program: run.program, seconds: run.active });
  if (run.kind === 'pelvic') markKept('kegels');
  render();
  window.scrollTo(0, 0);
}

function goToStep(index) {
  if (index >= run.steps.length) return finish();
  run.index = Math.max(0, index);
  run.time = 0;
  signal(run.steps[run.index]);
  showStep();
}

function tick() {
  const now = Date.now();
  const passed = (now - lastTick) / 1000;
  lastTick = now;
  run.time += passed;
  run.active += passed;
  if (run.time >= run.steps[run.index].seconds) goToStep(run.index + 1);
  else showTime();
}

/** Skips a whole exercise. Going back starts this one again, or the one before if it has only just begun. */
function findExercise(direction) {
  const { steps, index } = run;
  const starts = steps.flatMap(({ type }, i) => (type === 'ready' ? [i] : []));
  if (!starts.length) return index + direction;
  return direction > 0
    ? (starts.find((start) => start > index) ?? steps.length)
    : (starts.findLast((start) => start < index) ?? 0);
}

/** Poses are skipped whole: getting ready and holding belong together. */
function findNeighbour(direction) {
  const { steps, index, kind } = run;
  if (kind === 'pelvic') return findExercise(direction);
  if (direction > 0) {
    const next = steps.findIndex(({ type }, i) => i > index && type === 'settle');
    return next < 0 ? steps.length : next;
  }
  const begin = steps[index].type === 'hold' ? index - 1 : index;
  return steps[index].type === 'hold' ? begin : begin - 2;
}

const isFlowing = ({ pose }) => Boolean(POSE_TEXT[pose].movement.flows);

/** Breathing in and out in turn. A flowing pose starts with the breath out. */
const isBreathingIn = (step) =>
  (Math.floor(run.time / BREATH_SECONDS) % 2 === 0) !== (isFlowing(step) && step.type === 'hold');

function getShare(step) {
  if (wantsStillness.matches) return 1;
  if (step.type === 'settle') return ease((run.time - MOVE_AFTER_SECONDS) / MOVE_SECONDS);
  return isFlowing(step) ? (1 + Math.cos((Math.PI * run.time) / BREATH_SECONDS)) / 2 : 1;
}

function drawPose() {
  const step = run.steps[run.index];
  const { movement, muscles } = POSE_TEXT[step.pose];
  const mirror = step.side === 2 ? 'transform="translate(240 0) scale(-1 1)"' : '';
  // The attribute is one of two fixed strings, so it is written straight into the markup.
  $('#player-figure').innerHTML = `<g ${mirror}>${drawFigure(movement, muscles, getShare(step))}</g>`;
}

const getPosition = (move) => KEGELS[move].position ?? run.position;

/** The position first, then the muscles themselves. */
function drawKegel() {
  const step = run.steps[run.index];
  const { type, move, side } = step;
  const movement = POSITION_MOVEMENTS[getPosition(move)];
  const share = wantsStillness.matches ? 0 : ease(1 - Math.abs((run.time % 2) - 1));
  const isGettingReady = type === 'ready' && (movement || drawKegelStart(move, 0));
  $('#player-figure').innerHTML = isGettingReady
    ? (drawKegelStart(move, share, side) ?? drawFigure(movement, [], share))
    : drawKegelMove(step, run.time, run.sex, run.steps[run.index - 1]?.type === 'ready');
  // Hidden, but its space stays, so nothing jumps.
  $('#player-key').style.visibility = isGettingReady ? 'hidden' : '';
}

/** Smooth movement between ticks, only while something moves. */
function animate() {
  frame = 0;
  if (!run || run.savedKey || run.isPaused || !$('#player-figure')) return;
  if (run.kind === 'pelvic') {
    drawKegel();
    frame = requestAnimationFrame(animate);
    return;
  }
  const step = run.steps[run.index];
  drawPose();
  if (step.type === 'settle' || isFlowing(step)) frame = requestAnimationFrame(animate);
}

/** A skip while paused still has to change the picture. */
const drawNow = () => (run.kind === 'pelvic' ? drawKegel() : drawPose());

function getWords(step) {
  if (run.kind === 'pelvic') {
    const { name, short } = KEGEL_TEXT[step.move];
    if (step.type === 'ready') {
      return {
        title: name + (step.side ? (step.side === 1 ? ', first side' : ', other side') : ''),
        detail: `${POSITIONS[getPosition(step.move)]}. ${short}`,
        count: `Exercise ${step.count} of ${step.of}`,
      };
    }
    const [title, detail] = PHASES[step.type];
    return { title, detail, count: `${name}, ${step.count} of ${step.of}` };
  }
  const { name, how } = POSE_TEXT[step.pose];
  const side = step.side && (step.side === 1 ? 'First side' : 'Other side');
  return { title: name, detail: how, count: side };
}

function showStep() {
  const step = run.steps[run.index];
  const { title, detail, count } = getWords(step);
  // The same pose is not read out twice.
  if (step.type !== 'hold') {
    $('#player-words').innerHTML = html`
      <h1 class="heading-large">${title}</h1>
      <p class="player__count">${count || ''}</p>
      <p>${detail}</p>
    `;
  }
  $('#player-figure').dataset.phase = step.type;
  if (run.isPaused) drawNow();
  else if (!frame) frame = requestAnimationFrame(animate);
  showTime();
}

function showTime() {
  const step = run.steps[run.index];
  const left = Math.max(1, Math.ceil(step.seconds - run.time));
  $('#player-time').textContent = step.seconds > 1 ? (run.kind === 'yoga' ? formatClock(left) : left) : '';
  $('#player-progress').innerHTML = progressBar(
    (getStepsSeconds(run.steps.slice(0, run.index)) + run.time) / run.total,
  );
  if (run.kind !== 'yoga') return;
  const isHeld = step.type === 'hold';
  $('#player-breath').textContent = isHeld
    ? isBreathingIn(step)
      ? 'Breathe in'
      : 'Breathe out'
    : 'Get ready';
}

const pauseButton = () =>
  html`${icon(run.isPaused ? 'play' : 'pause')}${run.isPaused ? 'Carry on' : 'Pause'}`;

const voiceButton = () => html`
  <button
    type="button"
    class="segmented__option"
    id="player-voice"
    data-action="practice:voice"
    aria-pressed="${isVoiceOn() ? 'true' : 'false'}"
  >
    Read aloud
  </button>
`;

const player = () => html`
  <section class="player container" aria-label="${run.name}">
    <div class="cluster cluster--apart">
      <b>${run.name}</b>
      <span class="cluster">
        ${run.kind === 'yoga' && canSpeak() && voiceButton()}
        <button type="button" class="button button--link" data-action="practice:end">End</button>
      </span>
    </div>
    <div id="player-progress"></div>
    <div class="player__stage">
      <svg class="stage" id="player-figure" viewBox="0 0 240 160" aria-hidden="true"></svg>
      ${run.kind === 'pelvic' && html`<div id="player-key">${pelvisKey()}</div>`}
    </div>
    <div class="player__clock">
      <span class="figure" id="player-time" role="timer"></span>
      ${run.kind === 'yoga' && html`<span id="player-breath"></span>`}
    </div>
    <div class="player__words" id="player-words" aria-live="polite"></div>
    <div class="player__controls">
      <button type="button" class="button button--large" data-action="practice:back">Back</button>
      <button
        type="button"
        class="button button--primary button--large"
        id="player-pause"
        data-action="practice:pause"
      >
        ${pauseButton()}
      </button>
      <button type="button" class="button button--large" data-action="practice:skip">Skip</button>
    </div>
    ${
      needsSugarNearby(getProfile()) &&
      run.kind === 'yoga' &&
      html`<p class="small muted">Keep something sugary near you if you use insulin or gliclazide.</p>`
    }
  </section>
`;

const feelButton = (value, label) => html`
  <button
    type="button"
    class="segmented__option"
    id="feel-${value}"
    data-action="practice:feel"
    data-value="${value}"
    aria-pressed="${run.feel === value ? 'true' : 'false'}"
  >
    ${label}
  </button>
`;

/** Tells people when today's practice reached a milestone, or how far the next one is. */
function milestoneNews() {
  const { days } = getPelvic();
  if (days === undefined) return null;
  const all = getMilestones(getProfile().care);
  const reached = MILESTONE_DAYS.indexOf(days);
  if (reached >= 0 && countPelvicRounds(state.practice, today()) === 1) {
    return html`
      <div class="panel" id="milestone-reached">
        <h2>Milestone reached: ${all[reached].name}</h2>
        <p>${all[reached].result}</p>
      </div>
    `;
  }
  const next = getNextMilestone(days);
  return (
    next &&
    html`<p>${pluralize(next.to - days, 'more day')} to your next milestone, ${all[next.index].name}.</p>`
  );
}

const done = (goal = getWeekGoal(getProfile()), dates = getYogaDatesThisWeek()) => html`
  <section class="container container--narrow section">
    <h1 class="heading-large">Done. Nicely held.</h1>
    <p class="lead">
      ${describePractice(run)}, ${pluralize(Math.max(1, Math.round(run.active / 60)), 'minute')}. It is in
      your progress.
    </p>
    ${run.kind === 'yoga' && goal.yoga > 0 && rounds(Math.min(dates.length, goal.yoga), goal.yoga, 'this week')}
    ${
      ['squeeze', 'routine'].includes(run.program) &&
      html`
        ${milestoneNews()}
        <p><b>How did the last few squeezes feel?</b></p>
        <div class="segmented">
          ${feelButton('ok', 'I held them')} ${feelButton('hard', 'They faded')}
          ${feelButton('ache', 'It aches')}
        </div>
        ${run.feel === 'hard' && html`<p>That is normal. The next round is a little easier.</p>`}
        ${run.feel === 'ache' && html`<p><b>Rest from squeezing for two days.</b> Your next rounds are only Reverse Kegels.</p>`}
      `
    }
    <div class="cluster player__after">
      ${run.kind === 'yoga' && nextStepButton()}
      <button
        type="button"
        class="button ${run.kind === 'yoga' ? 'button--link' : 'button--primary button--large'}"
        data-action="practice:close"
      >
        ${run.kind === 'yoga' ? 'Close' : 'Finish'}
      </button>
    </div>
  </section>
`;

export const practiceView = {
  render: () => (run.savedKey ? done() : player()),
  mount() {
    if (!run.savedKey) showStep();
  },
};

function setPaused(shouldPause) {
  if (shouldPause) pause();
  else resume();
  const button = $('#player-pause');
  if (button) button.innerHTML = pauseButton();
  if (!shouldPause && !frame) frame = requestAnimationFrame(animate);
}

// A phone in a pocket stops the clock, so nobody comes back to a session that ran on without them.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && isPlaying() && !run.isPaused) setPaused(true);
});

onActions({
  'practice:yoga'() {
    const { id, flow } = getChosenFlow();
    start({
      kind: 'yoga',
      home: getCurrentView() === 'today' ? 'today' : 'yoga',
      program: id,
      name: PROGRAMME_TEXT[id].name,
      steps: getYogaSteps(flow),
    });
  },
  'practice:pelvic'() {
    const plan = getPelvic();
    start({
      kind: 'pelvic',
      home: 'kegels',
      sex: getProfile().care.sex,
      program: plan.mode,
      name: PELVIC_NAMES[plan.mode],
      position: plan.position,
      steps: getKegelSteps(plan),
    });
  },
  'practice:routine'() {
    start({
      kind: 'pelvic',
      home: 'kegels',
      sex: getProfile().care.sex,
      program: 'routine',
      name: PELVIC_NAMES.routine,
      steps: getRoutineSteps(getProfile()),
    });
  },
  'practice:voice'(button) {
    setVoice(!isVoiceOn());
    button.setAttribute('aria-pressed', String(isVoiceOn()));
    announce();
  },
  'practice:pause': () => setPaused(!run.isPaused),
  'practice:skip': () => goToStep(findNeighbour(1)),
  'practice:back': () => goToStep(findNeighbour(-1)),
  'practice:end': finish,
  'practice:feel'({ dataset }) {
    run.feel = dataset.value;
    ratePractice(run.savedKey, run.feel);
    render();
    $(`#feel-${run.feel}`).focus();
  },
  'practice:close'() {
    const { home } = run;
    stopPractice();
    navigate(home);
  },
});
