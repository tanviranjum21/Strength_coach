/** Moving pictures of the pelvic floor exercises. */
import { KEGEL_MOVEMENTS } from '../../content/poses.js';
import { PHASES } from '../../content/practice.js';
import { KEGELS } from '../../domain/kegels.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { drawFigure } from './figure.js';
import { createLoop } from './loop.js';
import { drawPelvis, drawPelvisLens, getBodyShare, getPelvisMoment, pelvisKey } from './pelvis.js';

/** The muscles up close, or the whole body with the muscles in a lens. */
export function drawKegelMove(move, type, seconds, sex) {
  const moment = getPelvisMoment(type, seconds);
  const movement = KEGEL_MOVEMENTS[move];
  if (!movement) return drawPelvis(moment, sex);
  return html`${drawFigure(movement, [], getBodyShare(type, seconds))} ${drawPelvisLens(moment, sex)}`;
}

const SHORT_DOSE = { hold: 3, rest: 3 };
/** One repetition, or three where they are quick. */
const getDemoSteps = (move) => {
  const rep = KEGELS[move].rep(SHORT_DOSE);
  return move === 'quick' ? [...rep, ...rep, ...rep] : rep;
};
const getSeconds = (steps) => steps.reduce((total, [, seconds]) => total + seconds, 0);

function getMoment(steps, time) {
  let left = time % getSeconds(steps);
  const [type] = steps.find(([, seconds]) => left < seconds || ((left -= seconds), false));
  return { type, seconds: left, lift: getPelvisMoment(type, left).lift };
}

const GRAPH = { width: 240, rest: 34, height: 26, margin: 8 };
const getY = (lift) => GRAPH.rest - GRAPH.height * lift;
const getX = (share) => GRAPH.margin + (GRAPH.width - 2 * GRAPH.margin) * share;

/** The line of the squeeze over one demo: a plateau, spikes or a staircase. */
function getEffortPoints(move) {
  const steps = getDemoSteps(move);
  const total = getSeconds(steps);
  const count = 120;
  return Array.from({ length: count + 1 }, (_, i) => {
    const { lift } = getMoment(steps, Math.min((i / count) * total, total - 0.01));
    return `${getX(i / count).toFixed(1)},${getY(lift).toFixed(1)}`;
  }).join(' ');
}

const drawEffort = (move) => html`
  <line class="effort__rest" x1="8" x2="232" y1="${GRAPH.rest}" y2="${GRAPH.rest}" />
  <polyline class="effort__line" points="${getEffortPoints(move)}" />
`;

function showDemo(demo, time) {
  const { move, sex } = demo.dataset;
  const steps = getDemoSteps(move);
  const { type, seconds, lift } = getMoment(steps, time);
  $('svg.stage', demo).innerHTML = drawKegelMove(move, type, seconds, sex);
  const dot = $('.effort__dot', demo);
  dot.setAttribute('cx', getX((time % getSeconds(steps)) / getSeconds(steps)).toFixed(1));
  dot.setAttribute('cy', getY(lift).toFixed(1));
  const words = $('.kegel-demo__words', demo);
  if (words.textContent !== PHASES[type][0]) words.textContent = PHASES[type][0];
}

const pageLoop = createLoop('#main .kegel-demo', showDemo);
const guideLoop = createLoop('dialog .kegel-demo', showDemo);
export const playKegelDemo = pageLoop.start;
export const playGuideDemo = guideLoop.start;

export const kegelDemo = (move, sex, { isGuide = false } = {}) => html`
  <figure class="demo kegel-demo" data-move="${move}" data-sex="${sex}">
    <svg
      class="stage"
      viewBox="0 0 240 160"
      role="img"
      aria-label="The pelvic floor, a sling of muscle between the hip bones, ${
        move === 'relax' ? 'softening with each breath' : 'lifting and letting go'
      }"
    ></svg>
    <svg class="effort" viewBox="0 0 240 ${move === 'relax' ? 58 : 42}" aria-hidden="true">
      ${drawEffort(move)}
      <circle class="effort__dot" r="5.5" />
    </svg>
    <div class="demo__controls">
      ${isGuide ? guideLoop.button('kegels:play-guide') : pageLoop.button('kegels:play')}
      <b class="kegel-demo__words"></b>
    </div>
    <figcaption>${pelvisKey()}</figcaption>
  </figure>
`;

/** The body where it moves, and the line of the squeeze where only the muscles do. */
export const moveThumbnail = (move) =>
  KEGEL_MOVEMENTS[move]
    ? html`<svg class="stage" viewBox="0 0 240 160" aria-hidden="true">
        ${drawFigure(KEGEL_MOVEMENTS[move], [], 1)}
      </svg>`
    : html`<svg class="stage" viewBox="0 0 240 160" aria-hidden="true">
        <g transform="translate(18 ${move === 'relax' ? 8 : 24}) scale(0.85 2.6)">${drawEffort(move)}</g>
      </svg>`;

onActions({ 'kegels:play': pageLoop.toggle, 'kegels:play-guide': guideLoop.toggle });
