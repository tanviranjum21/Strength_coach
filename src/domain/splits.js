/** The ways to divide a week. Keys and workout names are kept with people's logs, so never rename them. */

/**
 * Each workout is a name and the movement patterns it asks for, in order.
 * The first style listed for a number of days is the default.
 */
const SPLITS = {
  2: {
    full: [
      ['Full body A', 'squat hpush hpull ham bi core'],
      ['Full body B', 'hinge vpush vpull lunge tri calf'],
    ],
    ul: [
      ['Upper', 'hpush hpull vpush vpull bi tri'],
      ['Lower', 'squat hinge lunge ham calf core'],
    ],
  },
  3: {
    full: [
      ['Full body A', 'squat hpush hpull side core'],
      ['Full body B', 'hinge vpush vpull lunge bi'],
      ['Full body C', 'squat hpush hpull ham tri calf'],
    ],
    ppl: [
      ['Push', 'hpush vpush hpush side tri'],
      ['Pull', 'vpull hpull vpull rear bi'],
      ['Legs', 'squat hinge lunge ham calf core'],
    ],
    ulf: [
      ['Upper', 'hpush hpull vpush vpull side'],
      ['Lower', 'squat hinge lunge calf core'],
      ['Full body', 'squat hpush hpull ham bi tri'],
    ],
  },
  4: {
    ul: [
      ['Upper A', 'hpush hpull vpush vpull bi tri'],
      ['Lower A', 'squat hinge lunge calf core'],
      ['Upper B', 'vpull hpush hpull side tri bi'],
      ['Lower B', 'hinge squat ham calf core'],
    ],
    full: [
      ['Full body A', 'squat hpush hpull side core'],
      ['Full body B', 'hinge vpush vpull bi calf'],
      ['Full body C', 'lunge hpush hpull tri core'],
      ['Full body D', 'squat vpush vpull ham rear'],
    ],
    pplf: [
      ['Push', 'hpush vpush hpush side tri'],
      ['Pull', 'vpull hpull rear bi'],
      ['Legs', 'squat hinge lunge ham calf'],
      ['Full body', 'squat hpush hpull vpull core'],
    ],
  },
  5: {
    mix: [
      ['Upper', 'hpush hpull vpush vpull side'],
      ['Lower', 'squat hinge ham calf core'],
      ['Push', 'hpush vpush side tri'],
      ['Pull', 'vpull hpull rear bi'],
      ['Legs', 'squat hinge lunge ham core'],
    ],
    ulf: [
      ['Upper A', 'hpush hpull vpush vpull bi'],
      ['Lower A', 'squat hinge lunge calf core'],
      ['Upper B', 'vpull hpush hpull side tri'],
      ['Lower B', 'hinge squat ham calf core'],
      ['Full body', 'squat hpush hpull rear core'],
    ],
    parts: [
      ['Chest', 'hpush hpush vpush tri core'],
      ['Back', 'vpull hpull vpull hpull rear'],
      ['Legs', 'squat hinge lunge ham calf'],
      ['Shoulders', 'vpush side rear vpush core'],
      ['Arms', 'bi tri bi tri calf'],
    ],
  },
};

/** The week somebody built by hand, in `profile.myWeek`. See own-plan.js. */
export const OWN_STYLE = 'own';
const USUAL_DAYS = 3;
/** Only a week built by hand can have one workout, or more than five. */
const getSplits = (days) => SPLITS[days] ?? SPLITS[USUAL_DAYS];

export const getStyles = (days) => Object.keys(getSplits(days));

/** The chosen style, or the default when it does not exist for this number of days. */
export function getStyle({ days, style }) {
  if (style === OWN_STYLE) return style;
  const styles = getStyles(days);
  return styles.includes(style) ? style : styles[0];
}

/** @returns {{ name: string, patterns: string[] }[]} */
export function getSplit({ days, style }) {
  const splits = getSplits(days);
  const workouts = splits[style] ?? Object.values(splits)[0];
  return Array.from({ length: days }, (_, i) => {
    const [name, patterns] = workouts[i % workouts.length];
    return { name, patterns: patterns.split(' ') };
  });
}
