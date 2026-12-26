/** A moving picture of the pelvic floor: it lifts on a squeeze, drops when let go, and moves with the breath. */
import { PHASES } from '../../content/practice.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { mix } from './figure-geometry.js';
import { createLoop } from './loop.js';

const wantsStillness = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (share) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, share)))) / 2;

/** How far below its resting place the floor drops on a deep breath in. */
const SOFTENED = -0.7;
const NATURAL_BREATH_SECONDS = 7;

/** Where each part of a round starts and ends, and how many seconds it takes to get there. */
const LIFTS = {
  squeeze: { from: 0, to: 1, takes: 0.9 },
  'let-go': { from: 1, to: 0, takes: 1.4 },
  quick: { from: 0, to: 1, takes: 0.3 },
  'quick-rest': { from: 1, to: 0, takes: 0.6 },
  in: { from: 0, to: SOFTENED, takes: 4 },
  out: { from: SOFTENED, to: 0, takes: 6 },
};

/** @returns {{ lift: number, breath: number }} Lift is 0 at rest and 1 squeezed. Breath is 1 when full. */
export function getPelvisMoment(type, seconds) {
  const { from, to, takes } = LIFTS[type] ?? { from: 0, to: 0, takes: 1 };
  const share = wantsStillness.matches ? 1 : ease(seconds / takes);
  const lift = mix(from, to, share);
  if (type === 'in' || type === 'out') return { lift, breath: lift / SOFTENED };
  const swing = (1 - Math.cos((2 * Math.PI * seconds) / NATURAL_BREATH_SECONDS)) / 2;
  return { lift, breath: wantsStillness.matches ? 0 : swing };
}

const HIP_BONE =
  'M70 70C62 58 80 50 93 60C106 71 107 90 99 104C95 113 93 120 98 129C90 135 80 127 82 112C84 96 73 86 70 70Z';

/** Seen from the front, on the same 240 by 160 stage as the exercise figures. */
export function drawPelvis({ lift, breath }, sex) {
  // A pelvis is wider on average in women.
  const width = { m: 0.95, f: 1.07 }[sex] ?? 1;
  const sag = mix(143, 104, lift);
  return html`
    <path
      class="pelvis__body"
      d="M80 0C88 34 62 56 56 92C53 116 58 140 60 160H113Q120 143 127 160H180C182 140 187 116 184 92C178 56 152 34 160 0Z"
    />
    <path class="pelvis__breath" d="M88 32Q120 ${mix(0, 26, breath).toFixed(1)} 152 32" />
    <g transform="translate(${120 * (1 - width)} 0) scale(${width} 1)">
      <path class="pelvis__bone" d="M105 62H135L127 96H113Z" />
      <path class="pelvis__bone" d="${HIP_BONE}" />
      <path class="pelvis__bone" d="${HIP_BONE}" transform="translate(240 0) scale(-1 1)" />
      <ellipse class="pelvis__bladder" cx="120" cy="${(99 - 5 * lift).toFixed(1)}" rx="16" ry="12" />
      <path
        class="pelvis__floor"
        d="M95 125Q120 ${sag.toFixed(1)} 145 125"
        stroke-width="${(9 + 3 * lift).toFixed(1)}"
      />
    </g>
  `;
}

export const pelvisKey = () => html`
  <p class="demo__muscles">
    <span class="muscle-key">Pelvic floor</span>
    <span class="muscle-key muscle-key--second">Bladder</span>
  </p>
`;

/** What the demo runs through, over and over. */
const DEMOS = {
  squeeze: [
    ['squeeze', 3],
    ['let-go', 3],
    ['quick', 1],
    ['quick-rest', 1.5],
    ['quick', 1],
    ['quick-rest', 2.5],
  ],
  relax: [
    ['in', 4],
    ['out', 6],
  ],
};

function showDemo(demo, time) {
  const steps = DEMOS[demo.dataset.mode];
  let left = time % steps.reduce((total, [, seconds]) => total + seconds, 0);
  const [type] = steps.find(([, seconds]) => left < seconds || ((left -= seconds), false));
  $('svg.stage', demo).innerHTML = drawPelvis(getPelvisMoment(type, left), demo.dataset.sex);
  const words = $('.kegel-demo__words', demo);
  if (words.textContent !== PHASES[type][0]) words.textContent = PHASES[type][0];
}

const loop = createLoop('.kegel-demo', showDemo);
export const playPelvisDemo = loop.start;

export const pelvisDemo = (mode, sex) => html`
  <figure class="demo kegel-demo" data-mode="${mode}" data-sex="${sex}">
    <svg
      class="stage"
      viewBox="0 0 240 160"
      role="img"
      aria-label="The pelvic floor, a sling of muscle between the hip bones, ${
        mode === 'relax' ? 'softening with each breath' : 'lifting and letting go'
      }"
    ></svg>
    <div class="demo__controls">
      ${loop.button('kegels:play')}
      <b class="kegel-demo__words"></b>
    </div>
    <figcaption>${pelvisKey()}</figcaption>
  </figure>
`;

onActions({ 'kegels:play': loop.toggle });
