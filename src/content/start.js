import { formatList } from './format.js';

/** Step 0: why somebody is here, in their own situation. The keys are stored in profiles, so never rename them. */
export const WHYS = {
  healthy: { name: 'Build a healthier life', goal: 'a healthier life' },
  strong: { name: 'Get my strength back', goal: 'getting your strength back' },
  weight: { name: 'Lose weight', goal: 'losing weight' },
  calm: { name: 'Feel calmer and sleep better', goal: 'feeling calmer and sleeping better' },
  flexible: { name: 'Move without feeling stiff', goal: 'moving freely' },
  private: { name: 'Erections, leaks or pelvic floor', goal: 'the thing you came for' },
};

/** Such as "losing weight and moving freely". A private reason is not named next to others. */
export function describeWhys(whys) {
  const open = whys.filter((why) => why !== 'private');
  return formatList((open.length ? open : whys).map((why) => WHYS[why].goal));
}

export const AGES = {
  a18: '18 to 29',
  a30: '30 to 39',
  a40: '40 to 49',
  a50: '50 to 59',
  a60: '60 or over',
};

export const LIVES = {
  desk: 'I sit most of the day',
  feet: 'I am on my feet all day',
  family: 'My family needs most of my time',
  shifts: 'I work shifts',
  back: 'I am coming back after a break or illness',
  time: 'I have time for myself',
};

export const FEELS = {
  good: 'Mostly good',
  mixed: 'Up and down',
  tired: 'Tired a lot of the time',
  low: 'Low, anxious or stressed',
  skip: 'I would rather not say',
};

const WHY_REPLIES = {
  healthy: 'Good reason. A healthy life is a few small things, done most days.',
  strong: 'Good. It is never too late to get stronger.',
  weight: 'We go steadily, with habits you can live with.',
  calm: 'We start with your breath and your bedtime, and go from there.',
  flexible: 'A few minutes most days does more than an hour once a week.',
  private: 'You are not the only one, and it can be trained. It stays between you and this app.',
};

const getWhyReply = (whys) => {
  if (whys.length < 2) return WHY_REPLIES[whys[0]];
  const stays = whys.includes('private') ? ' What is private stays between you and this app.' : '';
  return `Good. These go well together, so your plan covers all of them.${stays}`;
};

const LIFE_REPLIES = {
  desk: 'Then a short walk is worth a lot to you.',
  feet: 'Then we save your legs and keep it short.',
  family: 'Then it has to fit in the gaps. A few minutes counts.',
  shifts: 'Then nothing here depends on the clock.',
  back: 'Welcome back. We start lower than you think you need.',
  time: 'Good. We still start small, so it lasts.',
};

const FEEL_REPLIES = {
  good: 'Good to hear. Let us keep it that way.',
  mixed: 'That is most people. Some days you do more, some days less.',
  tired: 'Then sleep comes before effort.',
  low: 'Thank you for telling me. On hard days you choose: train, one gentle thing, or rest.',
  skip: 'That is fine.',
};

/** What the coach says above each question, picking up the last answer. */
export function getReply(stepId, { whys, name, life, feel, train }) {
  const replies = {
    why: 'Hello. I am your coach. A few taps, and you have a plan that fits you.',
    you: getWhyReply(whys),
    life: name ? `Good to meet you, ${name}.` : 'Good to meet you.',
    body: LIFE_REPLIES[life],
    feel: 'Thank you. Now I can work out numbers for you.',
    train: FEEL_REPLIES[feel],
    health:
      train === 'none'
        ? 'Habits first. That is a good place to start.'
        : 'Nice. First I check what is safe for you.',
    safety: 'Thank you.',
    level: 'All good so far.',
    week: 'Fewer days that you keep beat more days that you skip.',
    prog: 'Now let us turn your goal into a plan.',
    habits: 'Last one. These are what we do every day.',
  };
  return replies[stepId] ?? '';
}

const START_WITH = { lift: 'strength', mix: 'a mix', yoga: 'yoga' };

export function getTrainHint(train, whys) {
  if (train === 'none')
    return 'The pelvic floor exercises are their own short plan, and come next. Add training only if you want it.';
  const goals = whys.length > 1 ? 'goals' : 'goal';
  return `For your ${goals} I would start with ${START_WITH[train]}. Pick what you will enjoy. You can change it any day.`;
}
