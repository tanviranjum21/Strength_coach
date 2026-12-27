/**
 * The day as a few small steps. What somebody came for decides what is suggested, and how they feel today
 * decides what is asked. Keys are stored in `profile` and `days/<date>`, so never rename them.
 */
import { addDays, daysBetween, weekdayOf } from './dates.js';
import { getHoldReason, hasCondition } from './health.js';

/** In the order they come up in a day. `bed` and `up` ask about the night before. */
export const HABIT_KEYS = [
  'bed',
  'up',
  'phone',
  'water',
  'breathe',
  'stretch',
  'walk',
  'outside',
  'protein',
  'veg',
  'plate',
  'drink',
];
export const MOST_AT_START = 3;
export const MOST_HABITS = 5;
/** Habits somebody wrote themselves, in `profile.own`. */
export const MOST_OWN = 3;
const ASKED_NEXT_MORNING = ['bed', 'up', 'phone'];
export const isAboutLastNight = (key) => ASKED_NEXT_MORNING.includes(key);
/** Days to show up before one more habit is offered: two habits need 7, three need 21, four need 45. */
const DAYS_BEFORE_NEXT = { 1: 3, 2: 7, 3: 21, 4: 45 };
const DAYS_BETWEEN_OFFERS = 7;
const DEFAULT_HABITS = ['water', 'walk'];
export const DEFAULT_TIMES = { bedAt: '22:30', upAt: '07:00' };

/** What each reason for coming suggests. Everybody can change all of it. */
const SUGGESTIONS = {
  healthy: { train: 'mix', focus: 'health', days: 2, habits: ['water', 'walk', 'bed', 'veg', 'up'] },
  strong: { train: 'lift', focus: 'both', days: 3, habits: ['water', 'protein', 'bed', 'walk', 'up'] },
  weight: { train: 'mix', focus: 'fat', days: 2, habits: ['walk', 'water', 'veg', 'bed', 'protein'] },
  calm: { train: 'yoga', focus: 'health', days: 2, habits: ['breathe', 'bed', 'walk', 'water', 'up'] },
  flexible: { train: 'yoga', focus: 'health', days: 2, habits: ['walk', 'water', 'breathe', 'bed', 'veg'] },
  private: { train: 'none', focus: 'health', days: 2, habits: ['walk', 'water', 'bed', 'breathe', 'veg'] },
};
export const WHY_KEYS = Object.keys(SUGGESTIONS);

/** Every reason somebody gave. Profiles from before several could be chosen have only `why`. */
export const getWhys = ({ whys, why }) => {
  const chosen = whys ?? [why];
  return WHY_KEYS.filter((key) => chosen.includes(key));
};

/** The one reason that reminders may use. A private one is kept out of them while there is another. */
export const getMainWhy = (whys) => whys.find((key) => key !== 'private') ?? whys[0];

/** One kind of training that serves every reason. Lifting for one and yoga for another make a mix. */
function combineTraining(suggestions) {
  const kinds = [...new Set(suggestions.map(({ train }) => train))].filter((train) => train !== 'none');
  if (!kinds.length) return 'none';
  return kinds.length === 1 ? kinds[0] : 'mix';
}

/** Losing fat needs the most cardio and still has lifting, so it goes first. */
const FOCUS_ORDER = ['fat', 'both', 'health'];

/** The training that suits every reason together. */
export function suggestTraining(answers) {
  const whys = getWhys(answers);
  const suggestions = (whys.length ? whys : ['healthy']).map((why) => SUGGESTIONS[why]);
  return {
    train: combineTraining(suggestions),
    focus: FOCUS_ORDER.find((key) => suggestions.some(({ focus }) => focus === key)),
    days: Math.max(...suggestions.map(({ days }) => days)),
  };
}

/** The best habit for each reason, then the second best for each, and so on. */
function combineHabits(answers) {
  const whys = getWhys(answers);
  const lists = (whys.length ? whys : ['healthy']).map((why) => SUGGESTIONS[why].habits);
  return lists[0].flatMap((_, i) => lists.map((habits) => habits[i]));
}

/** Some people with heart trouble are told to drink less, and nobody on hold should be told to exert themselves. */
export function isHabitSafe(key, profile) {
  if (key === 'water') return !hasCondition(profile, 'heart');
  if (['walk', 'outside', 'stretch'].includes(key)) return !getHoldReason(profile);
  return true;
}

/** The habits that suit this person, best first. */
export function rankHabits(profile) {
  const { life, feel } = profile;
  const first = [
    life === 'desk' && 'walk',
    feel === 'low' && 'breathe',
    feel === 'tired' && life !== 'shifts' && 'bed',
  ].filter(Boolean);
  const ranked = [...new Set([...first, ...combineHabits(profile), ...HABIT_KEYS])];
  // The same bedtime every day makes little sense on shifts.
  const last = life === 'shifts' ? ranked.filter((key) => ASKED_NEXT_MORNING.includes(key)) : [];
  return [...ranked.filter((key) => !last.includes(key)), ...last].filter((key) => isHabitSafe(key, profile));
}

export const suggestHabits = (answers) => rankHabits(answers).slice(0, 2);

/** What setup fills in, small enough to say yes to. */
export function suggestStart(answers) {
  const { train, focus, days } = suggestTraining(answers);
  const needsLess =
    ['family', 'back'].includes(answers.life) || answers.feel === 'low' || answers.age === 'a60';
  return {
    train,
    focus,
    days: needsLess ? 2 : days,
    habits: suggestHabits(answers),
  };
}

export const getHabitKeys = (profile) =>
  [...HABIT_KEYS, ...(profile.own ?? []).map(({ id }) => id)].filter(
    (key) => (profile.habits ?? DEFAULT_HABITS).includes(key) && isHabitSafe(key, profile),
  );

const getStatus = (answer) => (answer === undefined ? 'open' : answer ? 'done' : 'skipped');

/** A day chosen for training, one missed yesterday, or any day before days were chosen. */
export function isTrainingDay(profile, trained, today) {
  const { days, since } = profile.rem ?? {};
  if (!days?.length) return true;
  const yesterday = addDays(today, -1);
  const missedYesterday =
    days.includes(weekdayOf(yesterday)) && yesterday >= since && !trained.has(yesterday);
  return days.includes(weekdayOf(today)) || missedYesterday;
}

/**
 * @typedef {{ key: string, status: 'open'|'done'|'skipped' }} DayStep
 * @param {object} options
 * @param {{ mood?: string, kept?: Record<string, boolean>, extra?: string[], dropped?: string[] }} options.day
 *   `extra` was picked for today only, and `dropped` was swapped for something else.
 * @param {'todo'|'short'|'done'|null} options.training Null on a rest day or on hold. `short` is a workout ended early.
 * @param {{ done: number, goal: number }|null} options.cardio Minutes today. Takes the place of the walk.
 * @param {{ done: number, rounds: number }|null} options.kegels
 * @returns {DayStep[]}
 */
export function getDaySteps({ profile, day = {}, training = null, cardio = null, kegels = null, today }) {
  const { kept = {}, mood, extra = [], dropped = [] } = day;
  // One gentle thing is the whole of a rough day.
  if (mood === 'rough')
    return [{ key: 'gentle', status: training === 'done' ? 'done' : getStatus(kept.gentle) }];

  const isFirstDay = profile.habitsFrom === today;
  let habits = getHabitKeys(profile).filter(
    (key) =>
      !(isFirstDay && ASKED_NEXT_MORNING.includes(key)) &&
      !(profile.newHabit?.key === key && profile.newHabit.from > today),
  );
  const added = extra.filter((key) => !habits.includes(key) && isHabitSafe(key, profile));
  habits = [...habits, ...added].filter((key) => !dropped.includes(key) && !(cardio && key === 'walk'));
  if (!training && !cardio && !kegels && !habits.length) habits = ['breathe'];

  const steps = habits.map((key) => ({ key, status: getStatus(kept[key]) }));
  const exercise = [];
  if (training) {
    const status = training === 'done' || kept.gentle ? 'done' : getStatus(kept.train);
    exercise.push({ key: 'train', status });
  }
  if (cardio) {
    const status = cardio.done >= cardio.goal ? 'done' : kept.cardio === false ? 'skipped' : 'open';
    exercise.push({ key: 'cardio', status });
  }
  const lastSmall = steps.findLastIndex(({ key }) =>
    ['bed', 'up', 'phone', 'water', 'breathe'].includes(key),
  );
  steps.splice(lastSmall + 1, 0, ...exercise);
  if (kegels) {
    const status = kegels.done >= kegels.rounds ? 'done' : kept.kegels === false ? 'skipped' : 'open';
    steps.push({ key: 'kegels', status });
  }
  return steps;
}

/** Last night cannot be done over, so an honest no is enough. Everything else has to be done. */
export const isStepLeft = ({ key, status }) =>
  isAboutLastNight(key) ? status === 'open' : status !== 'done';

/** What makes a day count: everything it asked for, and never only an answer. */
export const isWholeDay = (steps) => !steps.some(isStepLeft) && steps.some(({ status }) => status === 'done');

/** One more habit, once the ones they have are holding. */
export function getNextHabits(profile, totalDays, today) {
  const habits = getHabitKeys(profile);
  if (habits.length >= MOST_HABITS || totalDays < DAYS_BEFORE_NEXT[Math.max(1, habits.length)]) return [];
  if (profile.habitsAsked && daysBetween(profile.habitsAsked, today) < DAYS_BETWEEN_OFFERS) return [];
  return rankHabits(profile)
    .filter((key) => !habits.includes(key))
    .slice(0, 3);
}

/** Days since they began, counted in finished days. A break never takes one back. */
export const JOURNEY_DAYS = [1, 3, 7, 14, 21, 30, 45, 66, 100, 150, 200, 365];

export function getJourney(totalDays) {
  const next = JOURNEY_DAYS.find((days) => days > totalDays) ?? null;
  const previous = JOURNEY_DAYS.findLast((days) => days <= totalDays) ?? 0;
  return { next, previous, share: next ? (totalDays - previous) / (next - previous) : 1 };
}

const MANY_ROUGH_DAYS = 3;
/** Three rough days in a week is a reason to talk to somebody. */
export const isHavingAHardTime = (days, today) =>
  Object.values(days).filter(
    ({ date, mood }) => mood === 'rough' && date > addDays(today, -7) && date <= today,
  ).length >= MANY_ROUGH_DAYS;
