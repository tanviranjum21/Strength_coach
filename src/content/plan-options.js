/** Words for shaping a plan. The keys are stored in profiles, so never rename them. */

export const STYLES = {
  full: { name: 'Full body', detail: 'Everything each time. Best if you miss days.' },
  ul: { name: 'Upper and lower', detail: 'One half of your body at a time.' },
  ppl: { name: 'Push, pull, legs', detail: 'Similar movements together.' },
  ulf: { name: 'Upper, lower, full body', detail: 'Halves first, then everything once more.' },
  pplf: { name: 'Push, pull, legs, full body', detail: 'Similar movements, then a full day.' },
  mix: { name: 'Upper, lower, push, pull, legs', detail: 'Every muscle twice, in two ways.' },
  parts: { name: 'One area a day', detail: 'Most muscles once a week. For experienced lifters.' },
};

export const LENGTHS = { full: 'No limit', 60: '60 min', 45: '45 min', 30: '30 min' };

export const REP_CHOICES = {
  heavy: { name: 'Heavier', detail: 'Fewer reps, longer rests' },
  mix: { name: 'Balanced', detail: 'Mostly 6 to 15 reps' },
  light: { name: 'Lighter', detail: 'More reps, easier on joints' },
};

export const MAX_PRIORITIES = 2;
