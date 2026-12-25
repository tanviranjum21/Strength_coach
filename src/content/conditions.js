/**
 * What each health condition changes, in words. The rules themselves are in domain/health.js.
 * Sources are listed in docs/health-rules.md.
 *
 * @type {Record<string, { name: string, changes: string[], tips: string[] }>}
 */
export const CONDITIONS = {
  pre: {
    name: 'Prediabetes',
    changes: [
      '150 minutes of cardio a week, spread out so you never go more than two days without moving',
      'Strength work for every major muscle, because muscle uses up blood sugar',
    ],
    tips: [
      'Walk for 10 to 15 minutes after your biggest meal. It helps to flatten the rise in blood sugar.',
      'Sitting for long? Stand up and move for three minutes every half hour.',
      'If you carry extra weight, losing about 5% of it is a worthwhile first goal.',
    ],
  },
  t2: {
    name: 'Type 2 diabetes',
    changes: [
      '150 minutes of cardio a week, spread out so you never go more than two days without moving',
      'Strength work for every major muscle, because muscle uses up blood sugar',
      'Reminders about low blood sugar if your medicine can cause it',
    ],
    tips: [
      'Walk for 10 to 15 minutes after your biggest meal. It helps to flatten the rise in blood sugar.',
      'Look over your feet after training and get any sore or blister seen to early.',
      'Sitting for long? Stand up and move for three minutes every half hour.',
    ],
  },
  bp: {
    name: 'High blood pressure',
    changes: [
      'Lighter weights for 10 to 15 reps, in place of heavy sets',
      'Longer rests, and no long holds or head-down exercises',
      '150 minutes of easy cardio a week',
    ],
    tips: [
      'Breathe out as you push or pull. Never hold your breath during a rep.',
      'Get up slowly after floor exercises, more so if you take blood pressure tablets.',
      'Most salt is already in bread, sauces and ready meals. Adults should have no more than 6 g a day, about a teaspoon.',
    ],
  },
  chol: {
    name: 'High cholesterol',
    changes: [
      '150 minutes of cardio a week alongside your strength work',
      'Daily pointers on fibre and fats',
    ],
    tips: [
      'Aim for about 30 g of fibre a day. Oats, beans, lentils, fruit and wholegrains all add up.',
      'Swap some butter and fatty meat for olive oil, nuts and fish.',
      'If you take a statin and get muscle pain you cannot explain, tell your GP or pharmacist.',
    ],
  },
  heart: {
    name: 'Heart disease',
    changes: [
      'Your plan opens once your GP or heart team says strength training is fine',
      'Lighter weights for 10 to 15 reps, in place of heavy sets',
      'Longer rests, and no long holds or head-down exercises',
      'Cardio at a pace where you can talk',
    ],
    tips: [
      'Take five to ten easy minutes to warm up, and the same to cool down.',
      'Breathe out as you push or pull. Never hold your breath during a rep.',
      'If you have been given a spray or tablets for chest pain, keep them with you when you train.',
    ],
  },
};

export const LOW_SUGAR_TIP =
  'Your medicine may cause low blood sugar. Check before you train and keep something sugary with you.';
