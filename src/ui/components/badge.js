/** A badge for a number of finished days: a competition plate, seen from the front. */
import { JOURNEY_DAYS } from '../../domain/steps.js';
import { html } from '../html.js';

const COLOURS = ['black', 'green', 'yellow', 'blue', 'red'];

/** Heavier plates for later milestones, and round again. */
export const getBadgeColour = (days) => COLOURS[Math.max(0, JOURNEY_DAYS.indexOf(days)) % COLOURS.length];

export const badge = (days) => html`
  <svg class="badge badge--${getBadgeColour(days)}" viewBox="0 0 100 100" aria-hidden="true">
    <circle class="plate--${getBadgeColour(days)}" cx="50" cy="50" r="48" />
    <circle class="badge__ring" cx="50" cy="50" r="38" />
    <text class="badge__number" x="50" y="50" dy="0.35em">${days}</text>
  </svg>
`;
