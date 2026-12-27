/** Words for the cardio that is suggested. Keys are activity names and stay in the log. */
import { getEasyMinutes, isRunning, toMiles } from '../domain/cardio.js';
import { formatNumber, pluralize } from './format.js';

const PLACES = {
  Treadmill: 'on the treadmill',
  'Exercise bike': 'on the exercise bike',
  'Cross trainer': 'on the cross trainer',
  Row: 'on the rowing machine',
  Walk: 'of walking',
  Run: 'of running',
  Cycle: 'of cycling',
  Swim: 'of swimming',
  Gardening: 'of gardening',
  'Racket sport': 'of a racket sport',
  Football: 'of football',
};
export const nameCardio = (type, minutes) => `${pluralize(minutes, 'minute')} ${PLACES[type] ?? 'of cardio'}`;

export const DIAL_NAMES = { speed: 'Speed', incline: 'Slope', watts: 'Power' };

export function formatDial(name, value) {
  if (name === 'incline') return value ? `${value}%` : 'Flat';
  return `${formatNumber(value)} ${name === 'watts' ? 'watts' : 'km/h'}`;
}

const HOW = {
  Treadmill: ({ speed, incline }) =>
    `${speed < 4.5 ? 'An easy walk' : speed < 6.4 ? 'A brisk walk' : 'A steady run'}, about ${toMiles(speed)} mph. ${
      incline > 0
        ? 'Let your arms swing, and do not hang on the rails.'
        : 'Stand tall and let your arms swing.'
    }`,
  Walk: ({ speed }) =>
    speed < 4.5
      ? 'An easy walk, a little slower than most people walk to the shops.'
      : 'A brisk walk, as if you are a bit late.',
  'Exercise bike': () =>
    'Pedal about once a second. No power on the display? Turn the resistance up until you feel a light push.',
  'Cross trainer': () => 'Set the resistance to 3 or 4 of 10. Keep your heels down and stand tall.',
  Row: () =>
    'Set the fan to 3 to 5, and take about 20 strokes a minute. Push with your legs first, then pull.',
  Run: ({ speed }) =>
    speed < 7
      ? 'Run slowly for a minute, walk for two, and repeat. That is how most runners begin.'
      : 'A steady run you could keep up for the whole time.',
  Cycle: () => 'A flat route in an easy gear. Wear a helmet, and lights after dark.',
  Swim: () => 'Any stroke, at an easy pace. Rest at the wall whenever you like.',
};
export const describeHow = (type, settings) =>
  HOW[type]?.(settings) ?? 'Go at your own pace, and take short breaks when you need them.';

/** What to do now, while the clock runs. */
export const PHASE_TEXT = {
  warm: ['Start slowly', 'Let your body warm up. It beeps when it is time to speed up.'],
  steady: ['Now your normal pace', ''],
  cool: ['Slow down', 'Nearly there. Let your breathing settle.'],
  over: ['Cardio finished', 'Well done. Save it, and it is ticked off for today.'],
  paused: ['Paused', 'Carry on when you are ready, or stop here. Every minute counts.'],
};

const REASONS = {
  usual: 'Your usual.',
  outside: 'Free, and you can start at your front door.',
  kneeOutside: 'Pick flat ground, which is kinder to your knees.',
  knee: 'It is kind to your knees.',
  joints: 'It carries your weight, so it is kind to your joints.',
  back: 'Walking suits most sore backs.',
  simple: 'The simplest place to begin.',
};
const SETTING_REASONS = {
  more: 'You have done this three times, so it goes up a little.',
  less: 'Last time was very hard, so it is a little easier.',
  tired: 'A little easier today.',
};
export const explainCardio = (activityReason, settingReason) =>
  SETTING_REASONS[settingReason] ?? REASONS[activityReason] ?? '';

/** How to spend the minutes, and how it should feel. The talk test works for everybody, on any medicine. */
export function describePace(type, settings, minutes, isWarm) {
  const easy = getEasyMinutes(minutes, isWarm);
  const feel = isRunning(type, settings)
    ? 'You should still manage a short sentence.'
    : 'You should be able to talk, but not sing.';
  return `Go slower for the first and last ${easy === 1 ? 'minute' : `${easy} minutes`}. ${feel}`;
}
