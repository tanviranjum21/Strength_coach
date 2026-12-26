/** The picture beside the headline: a barbell that loads up over the week, or a pose for people who only do yoga. */
import { formatWeekday } from '../../content/format.js';
import { POSE_TEXT } from '../../content/poses.js';
import { PROGRAMMES } from '../../domain/practice.js';
import { doesLift } from '../../domain/training.js';
import { getProfile } from '../../services/selectors.js';
import { getWeekLog } from '../../services/training.js';
import { html } from '../html.js';
import { barbell } from './barbell.js';
import { drawFigure } from './figure.js';

export function posePicture(programme = 'w-balance') {
  const { movement, muscles } = POSE_TEXT[PROGRAMMES[programme].first[0]];
  return html`
    <svg class="stage hero__pose" viewBox="0 0 240 160" aria-hidden="true">
      ${drawFigure(movement, muscles, 1)}
    </svg>
  `;
}

export function weekPicture({ animate = null, programme } = {}) {
  if (!doesLift(getProfile())) return posePicture(programme);
  const { goal, dates } = getWeekLog();
  return barbell(dates.length, goal.total, { labels: dates.map(formatWeekday), animate });
}
