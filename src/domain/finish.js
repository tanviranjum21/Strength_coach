/** What a workout was good for: the muscles it reached, and what went up since last time. Only real figures. */
import { EXERCISE_BY_ID, MUSCLES } from './exercises.js';
import { getMilestones } from './milestones.js';
import { getHistory, getPersonalBests } from './progression.js';
import { countPlannedSets, countRecentSets } from './schedule.js';
import { getSetGoal } from './targets.js';

const getDone = (entry) => entry.sets.filter((set) => set.done && set.r > 0).length;

/**
 * The muscles that were worked, most sets first. One that only helps counts as half a set.
 * @returns {{ name: string, sets: number, isMain: boolean, week: number, goal: number }[]}
 */
export function getMusclesWorked(sessions, session, profile) {
  const week = countRecentSets(sessions, session.date);
  const planned = countPlannedSets(profile);
  const goal = getSetGoal(profile);
  return MUSCLES.map((name) => {
    let sets = 0;
    let isMain = false;
    for (const entry of session.ex) {
      if (EXERCISE_BY_ID[entry.id]?.pattern === 'yoga') continue;
      const place = EXERCISE_BY_ID[entry.id]?.muscles.indexOf(name) ?? -1;
      const done = getDone(entry);
      if (place < 0 || !done) continue;
      sets += place ? done / 2 : done;
      isMain ||= place === 0;
    }
    return { name, sets, isMain, week: week[name], goal: Math.min(goal, planned[name] || goal) };
  })
    .filter(({ sets }) => sets > 0)
    .sort((a, b) => b.isMain - a.isMain || b.sets - a.sets);
}

const topWeight = ({ sets }) => Math.max(...sets.map(({ w }) => w || 0));
const countReps = ({ sets }) => sets.reduce((total, { r }) => total + r, 0);

/**
 * Compares each exercise with the time before.
 * @returns {{ gains: { id: string, isBest: boolean, kind: 'weight'|'reps', from: number, to: number }[],
 *   first: number, compared: number }} `first` counts the exercises done for the first time.
 */
export function compareWithLast(sessions, session) {
  const bests = new Set(getPersonalBests(sessions, session).map(({ id }) => id));
  const gains = [];
  let first = 0;
  let compared = 0;
  for (const id of new Set(session.ex.filter(getDone).map((entry) => entry.id))) {
    const history = getHistory(sessions, id, session.unit);
    const now = history.find(({ sessionId }) => sessionId === session.id);
    const last = history.find(({ start }) => start < session.start);
    if (!now) continue;
    if (!last) {
      first++;
      continue;
    }
    compared++;
    const [w, lastW] = [topWeight(now), topWeight(last)];
    const [reps, lastReps] = [countReps(now), countReps(last)];
    const isBest = bests.has(id);
    if (w > lastW) gains.push({ id, isBest, kind: 'weight', from: lastW, to: w });
    else if (w === lastW && reps > lastReps)
      gains.push({ id, isBest, kind: 'reps', from: lastReps, to: reps });
  }
  return { gains: gains.sort((a, b) => b.isBest - a.isBest), first, compared };
}

/** The milestones this workout passed, and the one that is nearest now. */
export function getMilestoneNews(sessions, session) {
  const { [session.id]: _now, ...before } = sessions;
  const was = Object.fromEntries(getMilestones(before).map(({ kind, passed }) => [kind, passed.length]));
  const all = getMilestones(sessions);
  return {
    passed: all.flatMap(({ kind, passed }) =>
      passed.length > was[kind] ? [{ kind, step: passed.at(-1) }] : [],
    ),
    next: all.filter(({ next }) => next).sort((a, b) => b.share - a.share)[0] ?? null,
  };
}
