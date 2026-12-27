/** What to do with a workout that was left halfway. Every change returns its undo. */
import { MORE_TIME_MS, bringBack, canStillCount, getDaysToMoveTo } from '../domain/pause.js';
import { getPushState } from './push.js';
import { getActiveSession, getProfile, today } from './selectors.js';
import { getShortWorkout } from './steps.js';
import { remove, restore, save, state } from './store.js';

export const getHalfway = () => getActiveSession() ?? getShortWorkout();
export const getMoveDays = () => getDaysToMoveTo(getProfile(), state.days, today());
export const isOnBreak = () => state.days[today()]?.pause === 'break';

/** Whether a notification can really follow. */
export function canRemind() {
  const { rem } = getProfile();
  return Boolean(rem?.push || rem?.pushStreak) && getPushState() === 'on';
}

const hasTicks = ({ ex }) => ex.some(({ sets }) => sets.some(({ done }) => done));

/** Remembers how things were. @returns {() => void} */
function keepBefore(session) {
  const day = `days/${today()}`;
  const before = state.days[today()];
  return () => {
    restore(`sessions/${session.id}`, session);
    restore(day, before);
  };
}

/** Only a workout of today changes what today asks for. */
function markToday(pause) {
  const date = today();
  const day = state.days[date];
  const kept = { ...day?.kept, train: pause === 'break' ? false : undefined };
  save(`days/${date}`, { ...day, date, kept, pause });
}

/** Saves what was done, or nothing when nothing was. */
function close(session) {
  const { to: _to, later: _later, ...rest } = session;
  if (hasTicks(session)) save(`sessions/${session.id}`, { ...rest, status: 'done' });
  else remove(`sessions/${session.id}`);
}

export const getLaterTime = () => new Date(Date.now() + MORE_TIME_MS);
/** Not past midnight, when the day is over. */
export const canHaveMoreTime = () => getLaterTime().getDate() === new Date().getDate();

export function askForTime(session) {
  const undo = keepBefore(session);
  save(`sessions/${session.id}`, { ...session, status: 'active', later: getLaterTime().getTime() });
  return undo;
}

export function takeBreak(session) {
  const undo = keepBefore(session);
  close(session);
  if (session.date === today()) markToday('break');
  return undo;
}

export function moveWorkout(session, to) {
  const undo = keepBefore(session);
  const { later: _later, ...rest } = session;
  save(`sessions/${session.id}`, { ...rest, status: 'moved', to, moves: (session.moves ?? 0) + 1 });
  if (session.date === today() || session.status === 'moved')
    markToday(canStillCount(session) ? 'moved' : 'break');
  return undo;
}

/** Lets go of a workout that was moved. The sets that were done stay in the log, on their own day. */
export function dropMoved(session) {
  const undo = keepBefore(session);
  close(session);
  return undo;
}

/** Whoever trains after all is not on a break. */
export function endPause() {
  const day = state.days[today()];
  if (!day?.pause) return;
  const { pause: _pause, ...rest } = day;
  save(`days/${today()}`, { ...rest, kept: { ...day.kept, train: undefined } });
}

export function pickUp(session) {
  save(`sessions/${session.id}`, bringBack(session, today(), Date.now()));
  endPause();
}

/** Today's workout that was moved to a later day, to say where it went. */
export const getMovedAway = () =>
  state.days[today()]?.pause
    ? Object.values(state.sessions).find(({ status, to }) => status === 'moved' && to > today())
    : undefined;
