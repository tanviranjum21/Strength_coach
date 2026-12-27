/** Words for the day's small steps. The rules are in domain/steps.js. */
import { formatClockTime } from './format.js';

export const HABIT_TEXT = {
  bed: { name: 'Go to bed on time', short: 'Bedtime' },
  up: { name: 'Get up on time', short: 'Morning' },
  phone: { name: 'No phone in bed', short: 'Phone' },
  water: { name: 'Drink more water', short: 'Water' },
  breathe: { name: 'Breathe slowly for two minutes', short: 'Breathe' },
  stretch: { name: 'Stretch for two minutes', short: 'Stretch' },
  walk: { name: 'Walk for ten minutes', short: 'Walk' },
  outside: { name: 'Get five minutes of daylight', short: 'Outside' },
  protein: { name: 'Protein with one meal', short: 'Protein' },
  veg: { name: 'Add one fruit or veg', short: 'Veg' },
  plate: { name: 'Make half of one plate veg', short: 'Plate' },
  drink: { name: 'Swap one sugary drink', short: 'Drink' },
};

/** What a habit is tied to. Keys are stored in `profile.cues`, so never rename them. */
export const CUES = {
  wake: 'After I wake up',
  teeth: 'After I brush my teeth',
  breakfast: 'After breakfast',
  lunch: 'After lunch',
  work: 'After work',
  dinner: 'After dinner',
  bed: 'Before I get into bed',
};

const getOwnName = (key, { own = [] }) => own.find(({ id }) => id === key)?.name ?? 'My own habit';

export const getHabitName = (key, profile) => HABIT_TEXT[key]?.name ?? getOwnName(key, profile);

const SHORT_NAMES = {
  ...Object.fromEntries(Object.entries(HABIT_TEXT).map(([key, { short }]) => [key, short])),
  cardio: 'Cardio',
  kegels: 'Kegels',
  gentle: 'Your choice',
};

export const getShortName = (key, profile) => SHORT_NAMES[key] ?? getOwnName(key, profile);

/** The size of each step, for the day's list. @type {Record<string, (times: { bedAt: string, upAt: string }) => string>} */
export const STEP_NOTES = {
  bed: ({ bedAt }) => `by ${formatClockTime(bedAt)}`,
  up: ({ upAt }) => `by ${formatClockTime(upAt)}`,
  phone: () => 'not in bed',
  water: () => 'one glass',
  breathe: () => '2 min',
  stretch: () => '2 min',
  walk: () => '10 min',
  outside: () => '5 min',
  protein: () => 'one meal',
  veg: () => 'one portion',
  plate: () => 'half veg',
  drink: () => 'one swap',
  kegels: () => 'one round',
};

/** @type {Record<string, (profile: object) => { title: string, detail: string, yes?: string, no?: string }>} */
const STEP_TEXT = {
  bed: ({ bedAt }) => ({
    title: `Were you in bed by ${formatClockTime(bedAt)} last night?`,
    detail: 'The night before decides a lot of the day after.',
    yes: 'Yes',
    no: 'Not last night',
  }),
  up: ({ upAt }) => ({
    title: `Did you get up by ${formatClockTime(upAt)}?`,
    detail: 'The same time each day makes mornings easier.',
    yes: 'Yes',
    no: 'Not today',
  }),
  phone: () => ({
    title: 'Did you keep the phone out of bed last night?',
    detail: 'Charging it across the room makes this one easy.',
    yes: 'Yes',
    no: 'Not last night',
  }),
  stretch: () => ({
    title: 'Stretch for two minutes',
    detail: 'Neck, shoulders, hips. Slow, and never into pain.',
    yes: 'Done',
  }),
  outside: () => ({
    title: 'Get five minutes of daylight',
    detail: 'Stand outside, or take your tea to the doorstep.',
    yes: 'Done',
  }),
  water: () => ({
    title: 'Drink a glass of water',
    detail: 'Go and get one now. I will wait.',
    yes: 'Done',
  }),
  walk: () => ({
    title: 'Walk for ten minutes',
    detail: 'Round the block, to the shop, or on a phone call.',
    yes: 'I walked',
  }),
  veg: () => ({
    title: 'Add one fruit or veg to a meal',
    detail: 'A banana, a handful of peas, an apple on the way out.',
    yes: 'Done',
  }),
  plate: () => ({
    title: 'Make half of one plate veg',
    detail: 'Frozen or tinned counts. Eat the rest as you like it.',
    yes: 'Done',
  }),
  drink: () => ({
    title: 'Swap one sugary drink',
    detail: 'For water, tea or a sugar-free one.',
    yes: 'Done',
  }),
  protein: () => ({
    title: 'Have protein with one meal',
    detail: 'Eggs, chicken, fish, beans, tofu or yoghurt.',
    yes: 'Done',
  }),
  breathe: () => ({
    title: 'Breathe slowly for two minutes',
    detail: 'Sit down. In for four, out for six. I will count.',
  }),
};
export function getStepText(key, profile) {
  const text = STEP_TEXT[key]?.(profile) ?? {
    title: getOwnName(key, profile),
    detail: 'The small thing you chose yourself.',
    yes: 'Done',
  };
  const cue = CUES[profile.cues?.[key]];
  return cue ? { ...text, detail: `${cue}. ${text.detail}` } : text;
}

/** What the coach answers. Skipping is part of life, so it is never told off. */
export const KEPT_REPLIES = [
  'Nice. On to the next one.',
  'Good. That is how it builds.',
  'You are on a roll. Keep going.',
  'Look at you go.',
];
export const SKIPPED_REPLIES = {
  bed: 'It happens. Tonight is a new go.',
  up: 'It happens. Tomorrow is a new go.',
  phone: 'It happens. Tonight is a new go.',
};
export const SKIPPED_REPLY = 'Left for now. Do it later and today still counts.';

export const MOODS = {
  good: 'Good',
  ok: 'OK',
  tired: 'Tired',
  rough: 'Having a rough day',
};

export const MOOD_REPLIES = {
  good: 'Good. Let us use it.',
  ok: 'OK is plenty to work with.',
  tired: 'Then we keep it light today.',
  rough: 'Thank you for telling me. Train or do one gentle thing and today counts. Rest is fine too.',
};

export const GENTLE = {
  breathe: { name: 'Breathe with me', detail: 'Two minutes, sitting down' },
  yoga: { name: 'Light yoga', detail: 'Five slow minutes' },
  outside: { name: 'Step outside', detail: 'Five minutes of daylight, at any pace' },
  rest: { name: 'Rest today', detail: 'A day off. Your streak survives one' },
};

/** Said once, on the day it is reached. No promises about health, only about the habit. */
export const JOURNEY_TEXT = {
  1: ['Day one', 'You started. That is the hardest one.'],
  3: ['Three days', 'It is no longer a one-off.'],
  7: ['One week', 'Seven days finished. You know now that it fits your life.'],
  14: ['Two weeks', 'The days you do not feel like it are the ones that build it.'],
  21: ['Three weeks', 'Three weeks of small steps. Look how little it took each day.'],
  30: ['Thirty days', 'A month of keeping your word to yourself.'],
  45: ['Forty-five days', 'You probably do some of this without thinking now.'],
  66: [
    'Sixty-six days',
    'In a University College London study, this was the average time for a new habit to feel automatic.',
  ],
  100: ['One hundred days', 'A hundred times you chose this. It is part of who you are.'],
  150: ['One hundred and fifty', 'Look back at your first week and see how far that is.'],
  200: ['Two hundred', 'Two hundred days that nobody can take back.'],
  365: ['A full year', 'Three hundred and sixty-five days of showing up for yourself.'],
};
