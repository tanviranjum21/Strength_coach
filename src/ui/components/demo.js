/** Moving pictures of each exercise, drawn in the page. They play, pause, and can be dragged through a rep. */
import { MOVEMENTS } from '../../content/movements.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { onActions, onInputs } from '../events.js';
import { $, $$, html } from '../html.js';
import { drawFigure } from './figure.js';
import { icon } from './icons.js';

const SLOW_MS = 2400;
const QUICK_MS = 1200;
const PAUSE_MS = 500;
const HOLD_MS = 3000;
const LONGEST_FRAME_MS = 100;

const wantsStillness = matchMedia('(prefers-reduced-motion: reduce)');
/** Milliseconds into the rep, for each player on the page. */
const clocks = new WeakMap();
let frame = 0;
let lastTime = 0;

const ease = (share) => (1 - Math.cos(Math.PI * share)) / 2;

/** Lowering takes twice as long as lifting, the way it should in the gym. */
function getMoment({ slow, hold }, elapsed) {
  const there = slow === 'there' ? SLOW_MS : QUICK_MS;
  const back = slow === 'back' ? SLOW_MS : QUICK_MS;
  const top = hold ? HOLD_MS : PAUSE_MS;
  const time = elapsed % (there + top + back + PAUSE_MS);
  if (time < there) return { share: ease(time / there), step: 0 };
  if (time < there + top) return { share: 1, step: hold ? 0 : 1 };
  return { share: 1 - ease(Math.min(1, (time - there - top) / back)), step: 1 };
}

function show(demo, share, step) {
  const { id } = demo.dataset;
  $('svg.stage', demo).innerHTML = drawFigure(MOVEMENTS[id], EXERCISE_BY_ID[id].muscles, share);
  $$('.demo__steps li', demo).forEach((item, i) => item.classList.toggle('is-now', i === step));
}

function play(now) {
  frame = 0;
  const elapsed = Math.min(now - lastTime, LONGEST_FRAME_MS);
  lastTime = now;
  const playing = $$('.demo[data-playing]');
  for (const demo of playing) {
    const { top, bottom } = demo.getBoundingClientRect();
    if (bottom < 0 || top > innerHeight) continue;
    const time = (clocks.get(demo) ?? 0) + elapsed;
    clocks.set(demo, time);
    const { share, step } = getMoment(MOVEMENTS[demo.dataset.id], time);
    show(demo, share, step);
    $('input', demo).value = share * 100;
  }
  if (playing.length) frame = requestAnimationFrame(play);
}

/** Call after new players were added to the page. */
export function playDemos() {
  if (frame || !$('.demo[data-playing]')) return;
  lastTime = performance.now();
  frame = requestAnimationFrame(play);
}

const playButton = (isPlaying) => html`${icon(isPlaying ? 'pause' : 'play')}${isPlaying ? 'Pause' : 'Play'}`;

export function demoPlayer(id) {
  const { steps } = MOVEMENTS[id];
  const { name, muscles } = EXERCISE_BY_ID[id];
  const [main, ...others] = muscles;
  const isPlaying = !wantsStillness.matches;
  return html`
    <figure class="demo" data-id="${id}" ${isPlaying ? 'data-playing' : ''}>
      <svg class="stage" viewBox="0 0 240 160" role="img" aria-label="How to do it: ${name}">
        ${drawFigure(MOVEMENTS[id], muscles, 0)}
      </svg>
      <div class="demo__controls">
        <button type="button" class="button button--compact" data-action="demo:toggle">
          ${playButton(isPlaying)}
        </button>
        <input
          type="range"
          min="0"
          max="100"
          value="0"
          aria-label="Move through one rep of ${name}"
          data-input="demo:scrub"
        />
      </div>
      <figcaption>
        <ol class="demo__steps">
          ${steps.map((step, i) => html`<li class="${i ? '' : 'is-now'}">${step}</li>`)}
        </ol>
        <p class="demo__muscles">
          <span class="muscle-key">${main}</span>
          ${others.map((muscle) => html`<span class="muscle-key muscle-key--second">${muscle}</span>`)}
        </p>
      </figcaption>
    </figure>
  `;
}

/** A still picture of the hardest part of the exercise, for lists. */
export const demoThumbnail = (id) => html`
  <svg class="stage stage--small" viewBox="0 0 240 160" aria-hidden="true">
    ${drawFigure(MOVEMENTS[id], EXERCISE_BY_ID[id].muscles, 1)}
  </svg>
`;

function setPlaying(demo, isPlaying) {
  demo.toggleAttribute('data-playing', isPlaying);
  $('[data-action="demo:toggle"]', demo).innerHTML = playButton(isPlaying);
  if (isPlaying) playDemos();
}

onActions({
  'demo:toggle'(button) {
    const demo = button.closest('.demo');
    setPlaying(demo, !demo.hasAttribute('data-playing'));
  },
});

onInputs({
  'demo:scrub'(slider) {
    const demo = slider.closest('.demo');
    setPlaying(demo, false);
    show(demo, slider.value / 100, slider.value < 100 ? 0 : 1);
  },
});
