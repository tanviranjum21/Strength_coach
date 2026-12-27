/** Choices offered during setup. The keys are stored in profiles, so never rename them. */

export const GOALS = {
  muscle: {
    name: 'Build muscle',
    detail: 'More sets, 75 min of cardio a week',
    summary: 'muscle',
  },
  both: {
    name: 'Muscle and fitness',
    detail: 'An even split, 120 min of cardio',
    summary: 'muscle and fitness',
  },
  fit: { name: 'Get fitter', detail: 'Shorter lifting, 150 min of cardio', summary: 'fitness' },
  fat: {
    name: 'Lose fat',
    detail: 'Lift to keep muscle, 200 min of cardio',
    summary: 'losing fat',
  },
  health: {
    name: 'Improve my health',
    detail: 'Steady strength work, 150 min of cardio',
    summary: 'better health',
  },
};

export const EQUIPMENT = { g: 'Full gym', d: 'Dumbbells and a bench', b: 'Just my body' };

export const EQUIPMENT_SUMMARY = { g: 'full gym', d: 'dumbbells and a bench', b: 'body weight only' };

export const LEVELS = {
  new: { name: 'New to it', detail: 'Under 6 months, or coming back', summary: 'New to lifting' },
  some: { name: 'Some experience', detail: '6 months to 2 years', summary: 'Some experience' },
  exp: { name: 'Experienced', detail: 'Over 2 years, steadily', summary: 'Experienced' },
};

export const SORE_AREAS = { knee: 'Knees', back: 'Lower back', shoulder: 'Shoulders' };

export const CARDIO_TYPES = [
  'Walk',
  'Treadmill',
  'Exercise bike',
  'Cross trainer',
  'Run',
  'Cycle',
  'Swim',
  'Row',
  'Football',
  'Racket sport',
  'Dance or class',
  'Gardening',
  'Sport',
  'Other',
];

/** Sunday first, matching Date.getDay(). */
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS_FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0];
export const SUGGESTED_DAYS = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 0],
};
