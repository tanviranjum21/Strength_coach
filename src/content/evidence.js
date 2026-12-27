/**
 * Why the programme is built the way it is, for people who want to check. Say only what a source says, name what it did
 * not test, and link it. Checked on 27 December 2026.
 */
export const EVIDENCE = {
  length: {
    title: 'Why 12 weeks?',
    points: [
      'The NHS weight loss plan is 12 weeks long.',
      'NICE, which sets health guidance in England, asks weight programmes for adults to last at least 3 months.',
      'A 2024 review of 20 studies found that a new health habit took about two months for the typical person: 59 to 66 days. Some needed 4 days, and some 335.',
      'A 2023 review found that beginners get stronger with as little as one light session a week, for at least the first 12 weeks.',
    ],
    sources: [
      ['NHS weight loss plan', 'https://www.nhs.uk/better-health/lose-weight/'],
      [
        'NICE guideline NG246',
        'https://www.nice.org.uk/guidance/ng246/chapter/planning-and-delivering-overweight-and-obesity-services-and-interventions',
      ],
      ['Habit review, 2024', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11641623/'],
      ['Strength review for beginners, 2023', 'https://pubmed.ncbi.nlm.nih.gov/37924459/'],
    ],
  },
  longer: {
    title: 'Is 12 the best number?',
    points: [
      'Nobody has shown that. It is a good length to see progress, not a magic one.',
      'Longer helps. In an English trial with 1,267 adults, those offered a 52-week group programme were 6.8 kg lighter after a year. With 12 weeks it was 4.8 kg, and with short advice alone 3.3 kg.',
      'Two years on, all three groups had put some of it back on. That is why the last part is about keeping habits, and why you can go on when it ends.',
    ],
    sources: [
      ['WRAP trial in The Lancet, 2017', 'https://pubmed.ncbi.nlm.nih.gov/28478041/'],
      ['Summary by the NIHR', 'https://evidence.nihr.ac.uk/?p=38629'],
    ],
  },
  strength: {
    title: 'Why strength training?',
    points: [
      'When people lose weight by diet alone, about a quarter of what goes is lean tissue, which includes muscle.',
      'A review that compared diet with and without strength training found that the training protects that tissue. It did not make the scales drop faster, so look at your strength as well.',
    ],
    sources: [
      [
        'Review of strength training during weight loss',
        'https://pmc.ncbi.nlm.nih.gov/articles/PMC12406911/',
      ],
    ],
  },
  small: {
    title: 'Do short sessions count?',
    points: [
      'Yes. A 2024 overview looked at small doses, such as one session a week, single sets and a few minutes at a time. All of them made people who did not train stronger.',
      'So a short session is a real one, and a good way to begin.',
    ],
    sources: [['Overview of small doses, 2024', 'https://pubmed.ncbi.nlm.nih.gov/38509414/']],
  },
  numbers: {
    title: 'Where do the weights, speeds and calories come from?',
    points: [
      'The UK Chief Medical Officers ask for 150 minutes of moderate activity a week, or 75 minutes of vigorous activity, and strength work on two days. Your cardio builds up to that.',
      'Moderate means that you can talk but not sing. It works at any age, and with medicines that slow your heart.',
      'No study says what an app should suggest as a first weight. Yours is a careful guess from your size, age, sex and experience. It is light on purpose, and your first workout corrects it.',
      'Calories are worked out from your weight, the time and the measured cost of each activity, without what your body burns at rest. For one person they can easily be a quarter too high or too low. They are never a reason to eat less, or to earn a meal.',
    ],
    sources: [
      [
        'UK Chief Medical Officers’ guidelines',
        'https://www.gov.uk/government/publications/physical-activity-guidelines-uk-chief-medical-officers-report/uk-chief-medical-officers-physical-activity-guidelines',
      ],
      ['2024 Compendium of Physical Activities', 'https://pacompendium.com/'],
      ['Resting energy, 1990', 'https://agris.fao.org/search/ar/records/65de26fe7c7033e84be9ee76'],
      ['Strength of men and women, 2023 review', 'https://pubmed.ncbi.nlm.nih.gov/36696264/'],
    ],
  },
  missing: {
    title: 'What if I miss a day?',
    points: [
      'In a University College London study, missing one chance did not noticeably hurt a new habit. Being very irregular did.',
      'So the streak forgives one day, and a hard week is followed by a lighter one.',
    ],
    sources: [
      [
        'University College London, 2009',
        'https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit',
      ],
    ],
  },
  pace: {
    title: 'How fast is safe?',
    points: [
      'The NHS advises 0.5 to 1 kg a week, about 1 to 2 lb. The app says so when you go faster than that.',
    ],
    sources: [
      [
        'NHS tips to lose weight',
        'https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/12-tips-to-help-you-lose-weight/',
      ],
    ],
  },
};

export const EVIDENCE_LIMITS =
  'These studies tested other programmes and people, not this app. The app itself has not been tested in a trial, and no doctor or physiotherapist has reviewed it. Your results can differ. It does not replace advice from your GP.';

/** For a healthier life, losing weight is not the point. */
export const EVIDENCE_FOR = {
  lean: ['length', 'longer', 'strength', 'small', 'numbers', 'missing', 'pace'],
  life: ['length', 'small', 'numbers', 'missing'],
};
