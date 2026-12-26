/** Words for yoga and pelvic floor training. The rules behind them are in domain/practice.js. */

export const SEXES = {
  m: { name: 'For men', detail: 'Programmes and wording for men' },
  f: { name: 'For women', detail: 'With periods, pregnancy and menopause in mind' },
  x: { name: 'Show me both', detail: 'Everything, whoever you are' },
};

const forSex = (record) => (sex) =>
  Object.entries(record)
    .filter(([, { only }]) => !only || sex === 'x' || only === sex)
    .map(([value, { name, detail }]) => ({ value, label: name, detail }));

/** Keys are stored in `profile.care`, so never rename them. */
export const getStageOptions = forSex({
  none: { name: 'None of these' },
  preg: { name: 'Pregnant', only: 'f' },
  baby6: { name: 'Gave birth in the last 6 months', only: 'f' },
  meno: { name: 'Perimenopause or menopause', only: 'f' },
  cath: { name: 'Prostate surgery, catheter still in', only: 'm' },
  pros: { name: 'Prostate surgery in the last 6 months, catheter out', only: 'm' },
});

export const getSignOptions = forSex({
  pain: { name: 'Pelvic pain, or trouble starting to pee' },
  numb: { name: 'New numbness around my genitals, bottom or inner thighs' },
  eye: { name: 'Glaucoma, or another problem with eye pressure' },
  bone: { name: 'Osteoporosis, or bones that break easily' },
});

const YOGA_AIMS = {
  hips: { name: 'Tight hips or hamstrings' },
  back: { name: 'A stiff lower back' },
  upper: { name: 'Desk neck and shoulders' },
  balance: { name: 'Better balance', only: 'f' },
  period: { name: 'Period pain', only: 'f' },
  sleep: { name: 'Sleep and stress' },
};
const KEGEL_AIMS = {
  leaks: { name: 'Bladder leaks' },
  erect: { name: 'Erections', only: 'm' },
  finish: { name: 'Finishing too soon', only: 'm' },
  advised: { name: 'My GP, midwife or physio told me to' },
  strong: { name: 'To keep them strong', detail: 'In pregnancy, after a birth or as I get older' },
};
/** Each screen asks only about its own. */
export const AIM_OPTIONS = { yoga: forSex(YOGA_AIMS), kegels: forSex(KEGEL_AIMS) };
export const getAimOptions = forSex({ ...YOGA_AIMS, ...KEGEL_AIMS });

export const PROGRAMME_TEXT = {
  'm-hips': { name: 'Hips and hamstrings', detail: 'Loosens what squats, running and sitting tighten.' },
  'm-chest': { name: 'Open chest and shoulders', detail: 'Undoes bench press and desk posture.' },
  'm-back': { name: 'Strong lower back', detail: 'Steady holds for your back, glutes and core.' },
  'w-hips': { name: 'Steady hips and back', detail: 'Strength and ease around your hips and lower back.' },
  'w-posture': {
    name: 'Neck, chest and posture',
    detail: 'Room to breathe after a day of sitting or carrying.',
  },
  'w-period': { name: 'Period ease', detail: 'Slow, supported poses for cramps and a heavy lower back.' },
  'w-balance': { name: 'Strength and balance', detail: 'Standing poses that load your legs and hips.' },
  sleep: { name: 'Switch off', detail: 'Slow breathing and long rests before bed.' },
  pregnancy: { name: 'Pregnancy yoga', detail: 'No lying on your back or front, and nothing upside down.' },
  recovery: { name: 'Gentle restart', detail: 'Breathing and easy movement while you heal.' },
};

/** Why today's programme was picked. */
export const REASONS = {
  stage: 'The one that suits you right now',
  lower: 'You trained your legs, so this is for your hips',
  upper: 'You trained your upper body, so this opens it up',
  aim: 'Picked from what you want help with',
  turn: 'Next in line for you',
};

/** Shown above the plan, on Today and on Yoga. */
export const STAGE_NOTES = {
  preg: {
    title: 'Your lifting plan is not made for pregnancy',
    body: 'Ask your midwife which exercises to keep. Stop and call your midwife or maternity unit if you bleed, leak fluid, feel faint, have pain, or notice your baby moving less.',
  },
  baby6: {
    title: 'Build back up slowly',
    body: 'Ask about lifting at your six to eight week check. See your GP if you leak, have pain, or feel a heaviness or bulge in your vagina.',
  },
  pros: {
    title: 'Ask your surgical team before you lift',
    body: 'They will say when heavy lifting is safe again. Gentle yoga and pelvic floor work can start before that if they agree.',
  },
  numb: {
    title: 'Get medical help now',
    body: 'New numbness around your genitals or bottom can mean a nerve in your back is being pressed. Go to A&E or call 999, above all with back pain, weak legs, or a change in how you pee or poo. Change your answers here once a doctor has cleared you.',
  },
  cath: {
    title: 'Wait until your catheter is out',
    body: 'Pelvic floor exercises and yoga open here once it is. Change your answers then, and ask your team when you can lift.',
  },
};

export const YOGA_STOP_NOTE =
  'Stretch to a gentle pull, never pain. Stop if you feel dizzy, breathless, or numb or tingling anywhere.';

const FIND_MEN = [
  'Tighten as if you were holding in wind.',
  'At the same time, tighten as if you were stopping yourself peeing.',
  'You should feel the base of your penis draw in and your testicles lift a little. A mirror helps.',
  'You can stop your pee once to check you have the right muscles. Never train that way.',
];
const FIND_WOMEN = [
  'Tighten as if you were holding in wind.',
  'At the same time, tighten as if you were stopping yourself peeing.',
  'You should feel a squeeze and lift inside, around your vagina.',
  'You can stop your pee once to check you have the right muscles. Never train that way.',
];
const FIND_BOTH = [
  ...FIND_MEN.slice(0, 2),
  'You should feel a squeeze and lift inside. Men may see the base of the penis draw in.',
  'You can stop your pee once to check you have the right muscles. Never train that way.',
];
export const HOW_TO_FIND = { m: FIND_MEN, f: FIND_WOMEN, x: FIND_BOTH };

export const PELVIC_RULES = [
  'Keep breathing. Leave your belly, buttocks and thighs loose.',
  'Let go completely after every squeeze. That is half of the exercise.',
  'Never push down, and do not practise while you pee.',
  'If your grip fades early, hold for less time and build up.',
  'Do a round in the morning, at midday and in the evening. Tie it to a meal or brushing your teeth.',
  'If it aches, stop squeezing for two days and do only Reverse Kegels.',
];

export const POSITIONS = {
  lying: 'Lying down with your knees bent',
  side: 'Lying on your side with a pillow between your knees',
  chair: 'Sitting near the front of a firm chair',
  pillow: 'Sitting with a pillow between your knees',
  kneeling: 'Kneeling on a mat or cushion',
  sitting: 'Sitting tall with your feet flat',
  standing: 'Standing with your feet apart',
  moving: 'Standing, or on a slow walk',
};

/** Extra lines for what somebody asked for, by aim, then by stage. */
export const PELVIC_TIPS = {
  erect: 'See your GP about your erections as well. Trouble with them can be an early sign of heart disease.',
  preg: 'These are safe in pregnancy, and make leaks less likely afterwards.',
  baby6: 'Start when it feels comfortable, and only once any catheter is out.',
  meno: 'Leaks are common around menopause, and training helps at any age.',
  pros: 'Follow the numbers your hospital gave you if they differ from these.',
};

export const PELVIC_HELP_NOTE =
  'Give it three months. If you still leak, or you cannot feel the squeeze, your GP can refer you to a pelvic health physiotherapist on the NHS.';

export const RELAX_NOTE = {
  title: 'Letting go comes first for you',
  body: 'You told us about pain or trouble starting to pee. That can mean the muscles are too tight, and squeezing can make it worse. Do this breathing instead, and ask your GP about a pelvic health physiotherapist.',
};

export const ACHE_NOTE = {
  title: 'Two days of letting go',
  body: 'Aching can mean the muscles are working too hard or staying tight. Do only this breathing until they settle. If the ache lasts, or you have trouble peeing, see your GP.',
};

/** What the player says in each part: the instruction, then a reminder. */
export const PHASES = {
  ready: ['Get ready', ''],
  squeeze: ['Squeeze and lift', 'Keep breathing.'],
  'let-go': ['Let go', 'Let it drop all the way.'],
  quick: ['Quick squeeze', 'Strong and short.'],
  'quick-rest': ['Let go', 'All the way.'],
  half: ['Lift halfway and hold', 'Light and steady. Keep breathing.'],
  'half-rest': ['Let go', 'Let it drop all the way.'],
  brace: ['Squeeze', 'Quick and strong.'],
  cough: ['Cough', 'Keep the lift.'],
  'cough-rest': ['Let go', 'Take a breath.'],
  up1: ['First step', 'Only a little.'],
  up2: ['Second step', 'A bit more.'],
  up3: ['Third step', 'All the way up.'],
  loose: ['Let go', 'Nothing left to hold.'],
  down: ['Lower slowly', 'Stay in control.'],
  'bridge-up': ['Squeeze, then hips up', 'Breathe out as you lift.'],
  'bridge-down': ['Hips down, then let go', 'Slowly.'],
  'breath-in': ['Breathe in', 'Let your belly widen and the floor drop.'],
  'breath-lift': ['Breathe out and lift', 'Gently, about half strength.'],
  'knee-out': ['Knee out', 'Slowly. Keep your hips level.'],
  'knee-in': ['Lift inside, knee in', 'Breathe out.'],
  'knees-out': ['Knees apart', 'Slowly, and let the floor drop.'],
  'knees-in': ['Lift inside, knees in', 'Breathe out.'],
  'drive-back': ['Sit your hips back', 'Breathe in and let go.'],
  'drive-up': ['Squeeze and come up tall', 'Breathe out.'],
  'baby-hold': ['Breathe and let go', 'Let the floor drop with every breath in.'],
  'lunge-hold': ['Ease forward and breathe', 'Let go inside. No squeezing.'],
  press: ['Squeeze, lift and press', 'Gently on the pillow. Keep breathing.'],
  release: ['Let go of both', 'Inside, and the pillow.'],
  'squat-down': ['Sit back and down', 'Stay loose inside.'],
  'squat-up': ['Squeeze and push up', 'Breathe out, and hold at the top.'],
  'squat-loose': ['Let go', 'All the way.'],
  'walk-squeeze': ['Lift at half strength', 'Keep walking and breathing.'],
  'walk-loose': ['Let go', 'Keep walking.'],
  rise: ['Squeeze and stand up', 'Breathe out as you rise.'],
  sit: ['Sit down, then let go', 'Slowly.'],
  in: ['Breathe in', 'Let your belly and pelvic floor widen.'],
  out: ['Breathe out', 'No pushing and no squeezing.'],
};

export const PELVIC_NAMES = {
  squeeze: 'Kegels',
  relax: 'Pelvic floor breathing',
  routine: 'Full Kegel routine',
};
export const describePractice = ({ kind, program }) =>
  kind === 'pelvic'
    ? (PELVIC_NAMES[program] ?? PELVIC_NAMES.squeeze)
    : (PROGRAMME_TEXT[program]?.name ?? 'Yoga');
