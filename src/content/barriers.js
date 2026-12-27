/** Words for workout sizes, and for what gets in the way. */
export const SIZES = {
  small: 'Just start',
  mid: 'Short',
  full: 'All of it',
};

export const SIZE_REASONS = {
  tired: 'Enough for a day like this',
  back: 'An easy way back in',
  chosen: 'Your usual',
  skips: 'Easier to begin after a busy week',
  unfinished: 'Long ones have been hard to finish',
  finished: 'You usually finish this one',
  comeback: 'This got you going again before',
  hardDay: 'This is often your hardest day',
  weekly: 'What we agreed for this week',
  trial: 'You are trying this for two weeks',
  lean: 'Short is the plan for these weeks',
  late: 'Fits before a late shift',
  travel: 'Needs no equipment',
  kids: 'Fits a day at home with the children',
  fasting: 'Gentle while you are fasting',
};

export const REASON_TEXT = {
  tired: 'Too tired',
  stress: 'Stressed',
  time: 'No time',
  pain: 'Pain or unwell',
  fancy: 'Did not fancy it',
  other: 'Something else',
};

/** What the coach says back. It never argues with the answer. */
export const REASON_REPLIES = {
  tired: ['That is fair', 'Resting is fine. If you want to keep the day, pick something light.'],
  stress: ['That sounds like a lot', 'You do not have to do anything. Some people find one of these helps.'],
  time: ['Busy day', 'You can leave it, or give it a few minutes.'],
  pain: [
    'Then be careful today',
    'Leave alone anything that hurts. For sharp pain, swelling, numbness, or pain that lasts over a week, see a GP or physiotherapist. Call 999 for chest pain, fainting or trouble breathing.',
  ],
  fancy: ['Honest answer', 'Leave it, or do something else instead.'],
  other: ['No problem', 'Leave it, or pick something small.'],
};

/** One change to try, for whatever comes up most. */
export const REASON_TIPS = {
  tired: ['Train on days when you have more energy, or earlier in the day.', 'Change my days', 'reminders'],
  stress: ['Two minutes of slow breathing first makes it easier to begin.', 'Breathe with me', 'breathe'],
  time: ['Make a small workout your usual one. Do more when you have the time.', null, null],
  pain: [
    'Tell your plan what hurts and it works around it. If it keeps coming back, see a GP or physiotherapist.',
    'Change my setup',
    'setup',
  ],
  fancy: ['Swap what you do not enjoy. The best plan is one you like.', 'Change what I train', 'profile'],
  other: ['Attach each habit to something you already do every day.', 'My habits', 'habits'],
};

export const COMEBACK_TEXT = {
  small: 'a five or ten minute start',
  mid: 'a short workout',
  full: 'a full workout',
  yoga: 'yoga',
};
