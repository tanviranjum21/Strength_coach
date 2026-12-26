/** Moving pictures of the pelvic floor exercises. */
import { KEGEL_MOVEMENTS } from '../../content/poses.js';
import { PHASES } from '../../content/practice.js';
import { KEGELS } from '../../domain/kegels.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { drawFigure } from './figure.js';
import { createLoop } from './loop.js';
import { drawPelvis, drawPelvisLens, getBodyShare, getPelvisMoment, pelvisKey } from './pelvis.js';

const both = (draw) => [-1, 1].map(draw);

/** Sitting on a chair, seen from the front, with a pillow between the knees. */
function drawPillowSqueeze(share) {
  const knee = 17 - 5 * share;
  const x = (offset) => (100 + offset).toFixed(1);
  return html`
    <path class="stage__floor" d="M-30 150H270" />
    <path class="pelvis__bone" d="M74 100H126V108H74Z M78 108H83V150H78Z M117 108H122V150H117Z" />
    ${both((side) => html`<path class="body body--arm" d="M${x(13 * side)} 54L${x(23 * side)} 78L${x((knee + 2) * side)} 96" />`)}
    <path class="body body--trunk" d="M87 54H113L108 97H92Z" />
    <path class="body body--arm" d="M100 52V36" />
    <circle class="body__head" cx="100" cy="33" r="8.5" />
    ${both((side) => html`<path class="body" d="M${x(8 * side)} 98L${x(knee * side)} 112L${x((knee - 1) * side)} 146L${x((knee + 6) * side)} 147" />`)}
    <rect
      class="kegel-pillow"
      x="${x(6 - knee)}"
      y="103"
      width="${(2 * knee - 12).toFixed(1)}"
      height="20"
      rx="4"
    />
  `;
}

/** Lying on a mat, seen from above. */
const drawLying = (legs) => html`
  <rect class="kegel-mat" x="48" y="6" width="104" height="148" rx="6" />
  ${legs}
  <path class="body body--trunk" d="M87 48H113L108 92H92Z" />
  <path class="body body--arm" d="M100 46V32" />
  <circle class="body__head" cx="100" cy="26" r="8.5" />
`;
/** `near` and `far` say how far each knee has opened. */
const drawFallout = (near, far) =>
  drawLying(html`
    ${both((side) => html`<path class="body body--arm" d="M${100 + 13 * side} 50L${100 + 22 * side} 72L${100 + 24 * side} 92" />`)}
    ${both((side) => {
      const open = side < 0 ? near : far;
      const knee = (100 + side * (9 + 27 * open)).toFixed(1);
      const height = (112 - 2 * open).toFixed(1);
      return html`<path
        class="body"
        d="M${100 + 8 * side} 92L${knee} ${height}L${100 + side * (9 + 2 * open)} 134"
      />`;
    })}
  `);
/** Knees towards the armpits, with the hands behind the thighs. */
const drawHappyBaby = (share) =>
  drawLying(
    both((side) => {
      const knee = (100 + side * (27 + 6 * share)).toFixed(1);
      return html`
        <path
          class="body"
          d="M${100 + 8 * side} 94L${knee} 76L${(100 + side * (24 + 6 * share)).toFixed(1)} 102"
        />
        <path class="body body--arm" d="M${100 + 13 * side} 50L${100 + 25 * side} 62L${100 + side * 21} 82" />
      `;
    }),
  );

/** The exercises where more than the pelvic floor moves, drawn some share of the way. */
const BODIES = {
  ...Object.fromEntries(
    Object.entries(KEGEL_MOVEMENTS).map(([id, movement]) => [id, (share) => drawFigure(movement, [], share)]),
  ),
  thigh: drawPillowSqueeze,
  fallout: (share) => drawFallout(share, 0),
  fallouts: (share) => drawFallout(share, share),
  baby: drawHappyBaby,
};

/** The other side is the same picture, turned over. The lens stays where it is. */
const drawSide = (body, side) =>
  side === 2 ? html`<g transform="translate(198 0) scale(-1 1)">${body}</g>` : body;

/** The muscles up close, or the whole body with the muscles in a lens. */
export function drawKegelMove({ move, type, side = 0 }, seconds, sex, isFromRest = false) {
  const moment = getPelvisMoment(type, seconds, isFromRest);
  if (!BODIES[move]) return drawPelvis(moment, sex);
  return html`${drawSide(BODIES[move](getBodyShare(type, seconds)), side)} ${drawPelvisLens(moment, sex)}`;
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

/** Their line goes below rest. */
const DROPS = new Set(['relax', 'breath', 'baby', 'lunge']);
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
  $('svg.stage', demo).innerHTML = drawKegelMove({ move, type }, seconds, sex);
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
    <svg class="effort" viewBox="0 0 240 ${DROPS.has(move) ? 58 : 42}" aria-hidden="true">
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
export const moveThumbnail = (move) => html`
  <svg class="stage" viewBox="0 0 240 160" aria-hidden="true">
    ${
      BODIES[move]
        ? BODIES[move](move === 'squat' ? 0 : 1)
        : html`<g transform="translate(18 ${DROPS.has(move) ? 8 : 24}) scale(0.85 2.6)"
            >${drawEffort(move)}</g
          >`
    }
  </svg>
`;

onActions({ 'kegels:play': pageLoop.toggle, 'kegels:play-guide': guideLoop.toggle });

/** Getting into place, before the first squeeze. */
export const drawKegelStart = (move, share, side = 0) => BODIES[move] && drawSide(BODIES[move](share), side);
