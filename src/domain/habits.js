/** Small daily goals, following UK guidance. Keys are stored with each day, so never rename them. */
import { countCardioMinutes } from './targets.js';

/** 150 minutes a week comes to about 22 a day. */
const MOVE_MINUTES = 22;
const DEFAULT_PROTEIN = 75;
/** The most that can be logged, so a slip of the thumb does no harm. */
export const HABIT_LIMITS = { veg: 15, drinks: 20, sleep: 14, protein: 500 };

/** How far along each habit is on a day. A strength workout fills the movement goal by itself. */
export function getDailyHabits({
  day = {},
  sessions = [],
  cardio = [],
  yogaMinutes = 0,
  proteinGoal = null,
}) {
  const minutes = cardio.reduce((total, entry) => total + countCardioMinutes(entry), yogaMinutes);
  const goals = {
    move: [sessions.length ? MOVE_MINUTES : minutes, MOVE_MINUTES],
    veg: [day.veg || 0, 5],
    protein: [day.protein || 0, proteinGoal ?? DEFAULT_PROTEIN],
    drinks: [day.drinks || 0, 6],
    sleep: [day.sleep || 0, 7],
  };
  return Object.entries(goals).map(([key, [value, goal]]) => ({
    key,
    value,
    goal,
    share: Math.min(1, value / goal),
    isDone: value >= goal,
  }));
}
