/** Words for the programmes. They never count calories, and food is never something to work off. */
export const PROGRAMMES = {
  lean: {
    name: 'Lose fat, keep strength',
    lead: 'Lose fat slowly, keep your strength, and find your way back after a bad week.',
  },
  life: {
    name: 'Build a healthier life',
    lead: 'A little training and a few small habits, one part at a time, until they run by themselves.',
  },
};

export const LENGTH_TEXT = {
  8: { name: '8 weeks', detail: 'A shorter go. About as long as many new habits need' },
  12: { name: '12 weeks, recommended', detail: 'Long enough to see progress, and short enough to picture' },
  24: { name: '24 weeks', detail: 'Slower changes, and more time to make them last' },
};

const PARTS = {
  start: {
    name: 'Start small',
    lean: 'Two short sessions a week, and one food habit. That is all for now.',
    life: 'Two short sessions a week, and one small habit. That is all for now.',
  },
  build: {
    name: 'Build',
    lean: 'Your full training days, a little more weight on the bar, and protein with your meals.',
    life: 'Your full training days, and a second habit once the first one runs by itself.',
  },
  dip: {
    name: 'Get past the dip',
    lean: 'The new has worn off. Swap what bores you, and plan for weekends.',
    life: 'The new has worn off. Swap what bores you, and look after your sleep and your head.',
  },
  last: {
    name: 'Make it last',
    lean: 'Choose the habits you want to keep when the programme is over.',
    life: 'Choose the habits you want to keep when the programme is over.',
  },
};
export const getPartText = (id, key) => ({ name: PARTS[key].name, words: PARTS[key][id] });

export const OVER_TEXT = {
  name: 'Keep it going',
  words:
    'You made it to the end. In research, people who keep going longer do better, so this is a good moment to go on.',
};
