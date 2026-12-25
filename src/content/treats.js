/** Words for a treat. Kind and plain: no calories, no guilt, nothing to work off. */
import { TREATS } from '../domain/treats.js';

const LABELS = { small: 'A small one, like an ice cream', big: 'A big one, like a takeaway' };
export const TREAT_OPTIONS = TREATS.map((value) => ({ value, label: LABELS[value] }));

export function describeTreat(treat, { walk, isFuelled }) {
  const what = treat === 'big' ? 'One big meal' : 'One treat';
  const lines = [`Enjoy it. ${what} does not undo your training.`];
  if (walk) {
    lines.push(
      `If you feel like it, an easy ${walk}-minute walk afterwards helps your body use the sugar. It is not a punishment.`,
    );
  }
  if (treat === 'big') {
    if (isFuelled) {
      lines.push(
        'Lifting today? With time for the whole workout, your first two big lifts get one extra set.',
      );
    }
    if (walk) lines.push('Leave two to three hours between a big meal and lifting.');
  } else if (walk) {
    lines.push('Your workout stays as planned.');
  }
  return lines;
}
