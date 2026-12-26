/** Goes through the poses of a session as a moving picture. */
import { POSE_TEXT } from '../../content/poses.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { drawFigure } from './figure.js';
import { createLoop } from './loop.js';

const MOVE_SECONDS = 1.6;
const SECONDS_A_POSE = 4;
const wantsStillness = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (share) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, share)))) / 2;

function showPose(element, time) {
  const ids = element.dataset.poses.split(' ');
  const id = ids[Math.floor(time / SECONDS_A_POSE) % ids.length];
  const seconds = time % SECONDS_A_POSE;
  const { name, movement, muscles } = POSE_TEXT[id];
  const flowing = (1 - Math.cos((2 * Math.PI * seconds) / SECONDS_A_POSE)) / 2;
  const share = movement.flows ? flowing : ease(seconds / MOVE_SECONDS);
  $('svg.stage', element).innerHTML = drawFigure(movement, muscles, wantsStillness.matches ? 1 : share);
  const words = $('.kegel-demo__words', element);
  if (words.textContent !== name) words.textContent = name;
}

const loop = createLoop('.pose-preview', showPose);
export const playPosePreview = loop.start;

/** @param {{ id: string }[]} flow */
export const posePreview = (flow) => html`
  <figure class="demo pose-preview" data-poses="${[...new Set(flow.map(({ id }) => id))].join(' ')}">
    <svg
      class="stage"
      viewBox="0 0 240 160"
      role="img"
      aria-label="The poses in this session, one by one"
    ></svg>
    <div class="demo__controls">${loop.button('yoga:play')} <b class="kegel-demo__words"></b></div>
  </figure>
`;

onActions({ 'yoga:play': loop.toggle });
