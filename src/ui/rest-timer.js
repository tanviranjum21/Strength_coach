/**
 * The countdown at the bottom of the page: the rest between sets, or a set that is held for time, such as a
 * plank. Survives a reload, because phones close pages in the background.
 */
import { formatClock } from '../content/format.js';
import { readLocal, writeLocal } from '../services/storage.js';
import { onActions } from './events.js';
import { $, html } from './html.js';
import { chime, shortBeep } from './sound.js';
import { showToast } from './toast.js';

const HIDE_AFTER_SECONDS = 20;
const GET_READY_SECONDS = 5;

/**
 * @type {{ end: number, kind?: 'ready'|'hold', seconds?: number, set?: object, rang?: boolean } | null}
 * Without a kind it is a rest.
 */
let countdown = readLocal('rest');
let shownKind = null;
let onHeld = () => {};

const BUTTONS = {
  rest: [
    ['rest:add', '+30 s'],
    ['rest:skip', 'Skip'],
  ],
  ready: [['rest:skip', 'Cancel']],
  hold: [['rest:stop-hold', 'Stop']],
};
const LABELS = { rest: 'Rest', ready: 'Get into position', hold: 'Hold' };

function start(next) {
  countdown = next;
  writeLocal('rest', countdown);
  tick();
}

const secondsFromNow = (seconds) => Date.now() + seconds * 1000;
const getSecondsLeft = () => Math.ceil((countdown.end - Date.now()) / 1000);

export const startRest = (seconds) => start({ end: secondsFromNow(seconds) });
export const stopRest = () => start(null);

/** @param {object} set Handed back to the `whenHeld` listener, with the seconds held. */
export const startHold = (seconds, set) =>
  start({ kind: 'ready', end: secondsFromNow(GET_READY_SECONDS), seconds, set });
export const whenHeld = (listener) => (onHeld = listener);

function finishHold(held) {
  const { set } = countdown;
  stopRest();
  onHeld(set, held);
}

function draw(kind, left) {
  const bar = $('#rest');
  if (shownKind !== kind) {
    bar.innerHTML = html`
      <span class="rest-timer__time" role="timer"></span>
      <span class="rest-timer__label" role="status">${LABELS[kind]}</span>
      ${BUTTONS[kind].map(
        ([action, label]) => html`
          <button type="button" class="button button--ghost" data-action="${action}">${label}</button>
        `,
      )}
    `;
    shownKind = kind;
  }
  bar.hidden = false;
  $('.rest-timer__time', bar).textContent = left > 0 ? formatClock(left) : 'Go';
}

function tick() {
  if (!countdown) {
    $('#rest').hidden = true;
    shownKind = null;
    return;
  }
  const { kind = 'rest', end, seconds } = countdown;
  const left = getSecondsLeft();
  // Long over: the phone was put away, so nobody knows how the set went.
  const isStale = left < -HIDE_AFTER_SECONDS - (kind === 'ready' ? seconds : 0);
  if (isStale) {
    if (kind !== 'rest') showToast('Your hold ended while you were away. Tick the set if you did it.');
    return stopRest();
  }
  if (kind === 'ready' && left <= 0) {
    shortBeep();
    return start({ ...countdown, kind: 'hold', end: end + seconds * 1000 });
  }
  if (kind === 'hold' && left <= 0) {
    chime();
    return finishHold(seconds);
  }
  draw(kind, left);
  if (left <= 0 && !countdown.rang) {
    countdown.rang = true;
    chime();
  }
}

onActions({
  'rest:add': () => start({ end: Math.max(Date.now(), countdown.end) + 30_000 }),
  'rest:skip': stopRest,
  'rest:stop-hold'() {
    const held = Math.min(countdown.seconds, countdown.seconds - getSecondsLeft());
    if (held > 0) finishHold(held);
    else stopRest();
  },
});

export const startRestClock = () => setInterval(tick, 250);
