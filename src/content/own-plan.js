/** Words for building a plan by hand, and for adding an exercise to it. */
import { formatList } from './format.js';

/** Weeks to start from, so nobody has to begin with an empty page. `days` and `style` are a split from splits.js. */
export const STARTERS = [
  { id: 'ppl', name: 'Push, pull, legs', detail: '3 days', days: 3, style: 'ppl' },
  { id: 'ul', name: 'Upper and lower', detail: '4 days', days: 4, style: 'ul' },
  { id: 'full', name: 'Full body', detail: '3 days', days: 3, style: 'full' },
  { id: 'parts', name: 'One area a day', detail: '5 days', days: 5, style: 'parts' },
];

export const KIT_TEXT = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell or kettlebell',
  machine: 'Machine or cable',
  body: 'Body weight or band',
};

const quote = (word) => `“${word}”`;

/** What to do about an answer that cannot be used. Never blames, and always says what would work. */
export function describeProblem({ problem, word, same, muscles }) {
  switch (problem) {
    case 'empty':
      return 'Type what the exercise is called.';
    case 'short':
      return 'Write the name in full, such as “Hip thrust”.';
    case 'long':
    case 'tooNew':
      return 'Keep it to the name only, such as “Close grip bench press”.';
    case 'rude':
      return 'Please leave that word out.';
    case 'link':
      return 'Links do not work here. Describe it in words.';
    case 'signs':
      return 'Use letters and numbers only.';
    case 'other':
      return `${quote(word)} does not sound like an exercise. Use the name you know from the gym or the mat.`;
    case 'random':
      return 'I cannot read that. Type the name the way your gym says it, such as “Cable crunch”.';
    case 'cardio':
      return 'That is cardio. Log it under Cardio on Today, where minutes count.';
    case 'noMove':
      return 'I do not see a movement in that name. Add one, such as press, row, curl, squat, raise, hold or stretch.';
    case 'same':
      return `We have ${same.name} already.`;
    case 'cueLong':
      return 'Keep this to one or two sentences.';
    case 'explain':
      return `${quote(word)} is new to me. Say in a sentence how the exercise is done, so I know it is one. For example: “Lie on your back and push the bar up.”`;
    case 'muscle':
      return 'Pick the muscle that works most.';
    case 'wrongMuscle':
      return `With that name it should be your ${formatList(muscles.slice(0, 4).map((muscle) => muscle.toLowerCase())).replace(' and ', ' or ')}. Pick one of those, or change the name.`;
    case 'kit':
      return 'Pick what you use for it.';
    case 'reps':
      return 'Use 1 to 50 reps, with the lowest first.';
    case 'seconds':
      return 'Use 5 to 300 seconds, with the lowest first.';
    case 'sets':
      return 'Use 1 to 10 sets.';
    default:
      return 'Rest 15 to 600 seconds.';
  }
}
