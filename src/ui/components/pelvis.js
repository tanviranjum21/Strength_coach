/** A moving picture of the pelvic floor: it lifts on a squeeze, drops when let go, and moves with the breath. */
import { html } from '../html.js';
import { mix } from './figure-geometry.js';

const wantsStillness = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (share) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, share)))) / 2;

/** How far below its resting place the floor drops on a deep breath in. */
const SOFTENED = -0.7;
const NATURAL_BREATH_SECONDS = 7;
const SLOW_BREATH_SECONDS = 10;

/** Where each part of a round starts and ends, and how many seconds it takes to get there. */
const LIFTS = {
  squeeze: { from: 0, to: 1, takes: 0.9 },
  'let-go': { from: 1, to: 0, takes: 1.4 },
  quick: { from: 0, to: 1, takes: 0.3 },
  'quick-rest': { from: 1, to: 0, takes: 0.6 },
  half: { from: 0, to: 0.5, takes: 0.9 },
  'half-rest': { from: 0.5, to: 0, takes: 1.2 },
  brace: { from: 0, to: 1, takes: 0.5 },
  cough: { from: 0.8, to: 1, takes: 0.5 },
  'cough-rest': { from: 1, to: 0, takes: 1.4 },
  up1: { from: 0, to: 0.33, takes: 0.6 },
  up2: { from: 0.33, to: 0.66, takes: 0.6 },
  up3: { from: 0.66, to: 1, takes: 0.6 },
  down: { from: 1, to: 0, takes: 4 },
  // The squeeze comes before the body moves, and stays until it is back.
  'bridge-up': { from: 0, to: 1, takes: 0.9 },
  'bridge-down': { from: 1, to: 0, takes: 1.4, after: 3 },
  rise: { from: 0, to: 1, takes: 0.9 },
  sit: { from: 1, to: 0, takes: 1.4, after: 3 },
  'breath-in': { from: 0.5, to: SOFTENED, takes: 3.5 },
  'breath-lift': { from: SOFTENED, to: 0.5, takes: 3 },
  'knee-out': { from: 0.7, to: 0, takes: 1.2 },
  'knee-in': { from: 0, to: 0.7, takes: 0.9 },
  'knees-out': { from: 0.7, to: 0, takes: 1.2 },
  'knees-in': { from: 0, to: 0.7, takes: 0.9 },
  'drive-back': { from: 1, to: 0, takes: 1.4 },
  'drive-up': { from: 0, to: 1, takes: 0.9 },
  press: { from: 0, to: 1, takes: 0.9 },
  release: { from: 1, to: 0, takes: 1.4 },
  'squat-up': { from: 0, to: 1, takes: 0.9 },
  'squat-loose': { from: 1, to: 0, takes: 1.4 },
  'walk-squeeze': { from: 0, to: 0.5, takes: 0.9 },
  'walk-loose': { from: 0.5, to: 0, takes: 1.2 },
  in: { from: 0, to: SOFTENED, takes: 4 },
  out: { from: SOFTENED, to: 0, takes: 6 },
};

/** @returns {{ lift: number, breath: number }} Lift is 0 at rest and 1 squeezed. Breath is 1 when full. */
export function getPelvisMoment(type, seconds, isFromRest = false) {
  // Stretches only follow the breath.
  if (type.endsWith('-hold')) {
    const breath = wantsStillness.matches
      ? 1
      : (1 - Math.cos((2 * Math.PI * seconds) / SLOW_BREATH_SECONDS)) / 2;
    return { lift: SOFTENED * breath, breath };
  }
  const { from: start, to, takes, after = 0 } = LIFTS[type] ?? { from: 0, to: 0, takes: 1 };
  // The first repetition begins with nothing to let go of.
  const from = isFromRest ? 0 : start;
  const share = wantsStillness.matches ? 1 : ease((seconds - after) / takes);
  const lift = mix(from, to, share);
  if (type === 'in' || type === 'out') return { lift, breath: lift / SOFTENED };
  const swing = (1 - Math.cos((2 * Math.PI * seconds) / NATURAL_BREATH_SECONDS)) / 2;
  return { lift, breath: wantsStillness.matches ? 0 : swing };
}

/** Two steps take this long, and a part of the walk is a whole number of them, so the legs never jump. */
const STRIDE_SECONDS = 1.25;

/** Where the body is between its two positions, for the exercises that move it. */
export function getBodyShare(type, seconds) {
  const isStill = wantsStillness.matches;
  if (type.startsWith('walk')) {
    return isStill ? 1 : (1 - Math.cos((2 * Math.PI * seconds) / STRIDE_SECONDS)) / 2;
  }
  if (type === 'baby-hold')
    return isStill ? 1 : (1 - Math.cos((2 * Math.PI * seconds) / SLOW_BREATH_SECONDS)) / 2;
  if (type === 'lunge-hold') return isStill ? 1 : ease(seconds / 2);
  if (['knee-out', 'knees-out'].includes(type)) return isStill ? 1 : ease(seconds / 2.7);
  if (['knee-in', 'knees-in'].includes(type)) return isStill ? 0 : 1 - ease((seconds - 0.7) / 2.5);
  if (type === 'drive-up') return isStill ? 1 : ease((seconds - 0.4) / 1.6);
  if (type === 'drive-back') return isStill ? 0 : 1 - ease(seconds / 2.4);
  if (type === 'squat-loose') return 1;
  if (type === 'press') return isStill ? 1 : ease((seconds - 0.4) / 0.9);
  if (type === 'release') return isStill ? 0 : 1 - ease(seconds);
  if (['bridge-up', 'rise', 'squat-up'].includes(type)) return isStill ? 1 : ease((seconds - 0.8) / 2);
  if (['bridge-down', 'sit', 'squat-down'].includes(type)) return isStill ? 0 : 1 - ease(seconds / 3);
  return 0;
}

const HIP_BONE =
  'M70 70C62 58 80 50 93 60C106 71 107 90 99 104C95 113 93 120 98 129C90 135 80 127 82 112C84 96 73 86 70 70Z';

/** The muscles, the bladder and the bones, without the body around them. */
const drawFloor = (lift, sex) => {
  // A pelvis is wider on average in women.
  const width = { m: 0.95, f: 1.07 }[sex] ?? 1;
  return html`
    <g transform="translate(${120 * (1 - width)} 0) scale(${width} 1)">
      <path class="pelvis__bone" d="M105 62H135L127 96H113Z" />
      <path class="pelvis__bone" d="${HIP_BONE}" />
      <path class="pelvis__bone" d="${HIP_BONE}" transform="translate(240 0) scale(-1 1)" />
      <ellipse class="pelvis__bladder" cx="120" cy="${(99 - 5 * lift).toFixed(1)}" rx="16" ry="12" />
      <path
        class="pelvis__floor"
        d="M95 125Q120 ${mix(143, 104, lift).toFixed(1)} 145 125"
        stroke-width="${(9 + 3 * lift).toFixed(1)}"
      />
    </g>
  `;
};

/** Seen from the front, on the same 240 by 160 stage as the exercise figures. */
export const drawPelvis = ({ lift, breath }, sex) => html`
  <path
    class="pelvis__body"
    d="M80 0C88 34 62 56 56 92C53 116 58 140 60 160H113Q120 143 127 160H180C182 140 187 116 184 92C178 56 152 34 160 0Z"
  />
  <path class="pelvis__breath" d="M88 32Q120 ${mix(0, 26, breath).toFixed(1)} 152 32" />
  ${drawFloor(lift, sex)}
`;

/** A lens in the corner, for exercises where the whole body moves. */
export const drawPelvisLens = ({ lift }, sex) => html`
  <circle class="pelvis__lens" cx="198" cy="42" r="37" />
  <g transform="translate(132 -11) scale(0.55)">${drawFloor(lift, sex)}</g>
`;

export const pelvisKey = () => html`
  <p class="demo__muscles">
    <span class="muscle-key">Pelvic floor</span>
    <span class="muscle-key muscle-key--second">Bladder</span>
  </p>
`;
