/** A workout that was left halfway: is everything alright, and what now? */
import { formatDay, formatTime, pluralize } from '../../content/format.js';
import { addDays } from '../../domain/dates.js';
import { canStillCount, isLeftAlone } from '../../domain/pause.js';
import { countSets } from '../../domain/training.js';
import {
  canHaveMoreTime,
  canRemind,
  getHalfway,
  getLaterTime,
  getMoveDays,
  getMovedAway,
} from '../../services/pause.js';
import { getName, today } from '../../services/selectors.js';
import { getFinishedDays, getMyStreakState } from '../../services/steps.js';
import { html } from '../html.js';
import { button, card, optionList } from './step-card.js';

const countLeft = (session) => {
  const { needed, done } = countSets(session);
  return pluralize(needed - done, 'set');
};

const describeSets = (session) => {
  const { done, total } = countSets(session);
  return done
    ? `You did ${done} of ${total} sets of ${session.name}.`
    : `You opened ${session.name} and have not ticked a set yet.`;
};

/** The honest price of stopping for today. */
function describeBreak() {
  const { streak, saved } = getMyStreakState();
  if (!streak) return 'What you did is saved';
  if (getFinishedDays().has(addDays(today(), -1)))
    return 'What you did is saved, and your streak survives one day off';
  return saved
    ? 'What you did is saved, and a saved rest day keeps your streak'
    : `Yesterday was off too, so your ${pluralize(streak, 'day')} start again`;
}

function getTitle(session) {
  if (session.later > Date.now()) return 'Take your time';
  if (session.status === 'done') return `${countLeft(session)} to go`;
  if (!isLeftAlone(session, Date.now())) return 'Carry on with your workout';
  return `Everything alright${getName() && `, ${getName()}`}?`;
}

/** Goes back into the workout, wherever it was left. */
const carryOn = (session) =>
  session.status === 'active'
    ? button('workout:resume', 'Continue workout', { kind: 'primary' })
    : button('workout:reopen', 'Back to the workout', {
        value: session.id,
        kind: 'primary',
        id: 'workout-reopen',
      });

export function pauseCard(session) {
  const { isEnough } = countSets(session);
  if (isEnough) {
    return card(
      'You did enough for it to count',
      `${describeSets(session)} Finish it, or do the last ones.`,
      html`<div class="cluster">
        ${button('workout:finish', 'Finish today’s workout', { kind: 'primary' })}
        ${button('workout:resume', 'Do the rest', { kind: 'link' })}
      </div>`,
    );
  }
  const isWaiting = session.later > Date.now();
  const time = formatTime(isWaiting ? session.later : getLaterTime());
  const options = [
    !isWaiting &&
      canHaveMoreTime() && [
        'time',
        'I need more time',
        canRemind() ? `I will ask again at ${time}` : 'It stays open until midnight',
      ],
    ['break', 'A break for today', describeBreak()],
    ['move', 'Finish it another day', 'Pick the day, and it waits for you there'],
  ].filter(Boolean);
  return card(
    getTitle(session),
    `${describeSets(session)} ${isWaiting ? (canRemind() ? `I will ask again at ${time}.` : 'It stays open until midnight.') : 'What would help?'}`,
    html`
      <div class="cluster">${carryOn(session)}</div>
      <div class="tap-list" id="pause-options">
        ${options.map(
          ([key, name, detail]) => html`
            <button type="button" class="tap-list__item" id="pause-${key}" data-action="pause:${key}">
              <b>${name}</b><span>${detail}</span>
            </button>
          `,
        )}
      </div>
      <p class="small">
        If something hurts, stop there. Call 999 for chest pain, fainting or trouble breathing.
        <a href="#support">I would like to talk to somebody</a>
      </p>
    `,
  );
}

export const moveCard = (session) =>
  card(
    `When will you finish ${session.name}?`,
    canStillCount(session)
      ? 'Your sets are kept. Finish the rest of today’s list and today still counts.'
      : 'It has moved before, so this time today will not count as finished.',
    html`
      ${optionList(
        'pause:day',
        getMoveDays().map(({ date, isTraining }) => [
          date,
          date === addDays(today(), 1) ? 'Tomorrow' : formatDay(date),
          isTraining && 'You train that day already. This goes first',
        ]),
      )}
      <div class="cluster">${button('pause:back', 'Back', { kind: 'link' })}</div>
    `,
  );

/** The day it was moved to has come. */
export const movedCard = (session) =>
  card(
    `Today you finish ${session.name}`,
    `${describeSets(session)} Another ${countLeft(session)} and it counts.`,
    html`<div class="cluster">
      ${button('workout:reopen', 'Finish it', { value: session.id, kind: 'primary', id: 'workout-reopen' })}
      ${button('pause:move', 'Another day', { kind: 'link' })}
      ${button('pause:drop', 'Let it go', { kind: 'link' })}
    </div>`,
  );

export function breakCard() {
  const session = getHalfway();
  return card(
    'Enjoy your break',
    `${describeBreak()}. See you tomorrow.`,
    session &&
      html`<div class="cluster">
        ${button('workout:reopen', 'I can do it after all', { value: session.id, kind: 'link', id: 'workout-reopen' })}
      </div>`,
  );
}

export function movedAwayNote() {
  const session = getMovedAway();
  if (!session) return null;
  return html`<p id="moved-away">
    ${session.name} waits for you on ${formatDay(session.to)}.
    ${button('workout:reopen', 'Do it today after all', { value: session.id, kind: 'link', id: 'moved-back' })}
  </p>`;
}
