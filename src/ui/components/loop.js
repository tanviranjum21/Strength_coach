/** A moving picture that plays over and over, and can be paused. */
import { $, html } from '../html.js';
import { icon } from './icons.js';

const wantsStillness = matchMedia('(prefers-reduced-motion: reduce)');
/** After a pause in drawing, such as a hidden tab, it carries on from where it was. */
const LONGEST_FRAME_SECONDS = 0.1;

/**
 * @param {string} selector The element that holds the picture. It may come and go.
 * @param {(element: HTMLElement, seconds: number) => void} show
 */
export function createLoop(selector, show) {
  let time = 0;
  let isPaused = wantsStillness.matches;
  let lastFrame = 0;
  let frame = 0;

  function play(now) {
    frame = 0;
    const element = $(selector);
    if (!element || isPaused) return;
    // The first frame can carry a time from just before the start.
    time += Math.max(0, Math.min((now - lastFrame) / 1000, LONGEST_FRAME_SECONDS));
    lastFrame = now;
    show(element, time);
    frame = requestAnimationFrame(play);
  }

  const label = () => html`${icon(isPaused ? 'play' : 'pause')}${isPaused ? 'Play' : 'Pause'}`;

  /** Call after the picture was added to the page. */
  function start() {
    const element = $(selector);
    if (!element) return;
    show(element, time);
    if (frame || isPaused) return;
    lastFrame = performance.now();
    frame = requestAnimationFrame(play);
  }

  return {
    start,
    button: (action) => html`
      <button type="button" class="button button--compact" data-action="${action}">${label()}</button>
    `,
    toggle(button) {
      isPaused = !isPaused;
      button.innerHTML = label();
      start();
    },
  };
}
