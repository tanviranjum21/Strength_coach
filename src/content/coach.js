/** How the coach talks, and the words for what it learned, the week, trials and the letter. */
import { formatShortDate, pluralize } from './format.js';
import { WEEKDAYS } from './options.js';
import { KEPT_REPLIES, MOOD_REPLIES, SKIPPED_REPLY } from './steps.js';

export const VOICES = {
  gentle: { name: 'Gentle', detail: 'Warm, and never in a hurry' },
  direct: { name: 'Direct', detail: 'Short and to the point' },
  facts: { name: 'Just the facts', detail: 'Numbers, no pep talk' },
};
export const CHATS = { some: 'As it is now', quiet: 'As little as possible' };

const days = (count) => pluralize(count, 'day');

const GREETINGS = {
  gentle: {
    first: () => 'This is day one. We keep it small.',
    back: () => 'It is good to see you. Nothing to catch up on. We start with today.',
    missed: (streak) => `Yesterday got away. Finish today and your ${days(streak)} are safe.`,
    streak: (streak) => `${days(streak)} in a row. Finish today to make it ${streak + 1}.`,
    fresh: () => 'Finish everything on today’s list and your streak begins.',
  },
  direct: {
    first: () => 'Day one. Pick one thing and do it.',
    back: () => 'You are back. Start with today.',
    missed: (streak) => `Finish today or lose your ${days(streak)}.`,
    streak: (streak) => `${days(streak)}. Make it ${streak + 1}.`,
    fresh: () => 'New start. Finish today’s list.',
  },
  facts: {
    first: () => 'Day 1.',
    back: () => 'New count from today. Your total days stay.',
    missed: (streak) => `Streak: ${days(streak)}. It ends if today is not finished.`,
    streak: (streak) => `Streak: ${days(streak)}.`,
    fresh: () => 'Streak: 0 days.',
  },
};

const REPLIES = {
  gentle: { kept: KEPT_REPLIES, moods: MOOD_REPLIES, skipped: SKIPPED_REPLY },
  direct: {
    kept: ['Done. Next.', 'Good. Keep going.', 'Do not stop now.', 'Solid.'],
    moods: {
      good: 'Good. Use it.',
      ok: 'OK is enough. Start.',
      tired: 'Then go light. Turn up anyway, or rest.',
      rough: 'Your call: train or one gentle thing, and today counts. Or rest.',
    },
    skipped: 'Left for now. Do it later and today counts.',
  },
  facts: {
    kept: ['Logged.'],
    moods: {
      good: 'Noted.',
      ok: 'Noted.',
      tired: 'Noted. Weights are lower today.',
      rough: 'Noted. Training or one gentle thing finishes today. Rest is a day off.',
    },
    skipped: 'Not done yet. Today is still open.',
  },
};

/** Profiles from before the choice hear the gentle one. */
const getVoice = ({ voice }) => (VOICES[voice] ? voice : 'gentle');

export const greet = (profile, kind, streak) => GREETINGS[getVoice(profile)][kind](streak);
export const replyToMood = (profile, mood) => REPLIES[getVoice(profile)].moods[mood];
export const replyToSkip = (profile) => REPLIES[getVoice(profile)].skipped;
export function replyToKept(profile, count) {
  const { kept } = REPLIES[getVoice(profile)];
  return kept[(count - 1) % kept.length];
}

/* What was learned */

export const TIME_NAMES = { morning: 'Mornings', afternoon: 'Afternoons', evening: 'Evenings' };

export const LIFE = {
  late: { name: 'Late shift', effect: 'Short is suggested, before you go.' },
  night: { name: 'Night shift', effect: 'No training. It moves to your next free day.' },
  travel: { name: 'Travelling', effect: 'Short, with no equipment.' },
  kids: { name: 'Home with the children', effect: 'A few minutes, at home.' },
  fasting: { name: 'Fasting', effect: 'Small and gentle.' },
  off: { name: 'Day off training', effect: 'Training moves to your next free day.' },
};

export const TRIALS = {
  morning: {
    name: 'Train in the morning',
    detail: 'Before the day gets in the way',
    counts: 'days with training',
  },
  evening: { name: 'Train in the evening', detail: 'Once the day is done', counts: 'days with training' },
  small: {
    name: 'Start small every time',
    detail: 'Just start is marked. Do more if you like',
    counts: 'days with training',
  },
  walk: { name: 'Walk after dinner', detail: 'Ten minutes, tied to a meal', counts: 'days with a walk' },
};

export function describeTrial({ before, after, id }) {
  const { counts } = TRIALS[id];
  const verdict =
    after > before
      ? 'That is more than before.'
      : after < before
        ? 'That is fewer than before.'
        : 'That is the same as before.';
  return `${after} ${counts} in these two weeks, and ${before} in the two before. ${verdict} It can be chance, so go by how it felt as well.`;
}

/* The letter */

export const LETTER_CHANGES = {
  lighter: {
    title: 'Make next week lighter',
    text: 'Half the training, and Just start is marked. Nothing to catch up on.',
    yes: 'Yes, lighter',
  },
  small: {
    title: 'Start small next week',
    text: 'Just start is marked every day. You can always do more.',
    yes: 'Yes, start small',
  },
  breathe: {
    title: 'Two minutes of slow breathing a day',
    text: 'Stress came up most. This goes on your list as a small step.',
    yes: 'Yes, add it',
  },
  pain: {
    title: 'Look after what hurts',
    text: 'Tell your plan what is sore and it works around it. If it lasts over a week, see a GP or physiotherapist.',
  },
  free: { title: '', text: 'Training moves to your next free day.', yes: 'Yes, keep it free' },
  steady: { title: 'Change nothing', text: 'It is working. The same again is plenty.' },
};

export const getChangeTitle = ({ change, day }) =>
  change === 'free' ? `Keep ${WEEKDAYS[day]} free of training` : LETTER_CHANGES[change].title;

export function describeWeekBest({ best, trained }) {
  if (!best) return null;
  const sessions = `${days(trained)} of training`;
  return best.isEver
    ? `${sessions}. That is your best week so far.`
    : `${sessions}. That is your best since the week of ${formatShortDate(best.date)}.`;
}
