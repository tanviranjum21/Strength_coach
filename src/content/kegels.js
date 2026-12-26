/** How to do each pelvic floor exercise, what it gives, and what to expect. The rules are in domain/kegels.js. */
import { getKegelNeeds } from '../domain/kegels.js';

/**
 * @typedef {{ name: string, short: string, how: string[], feel: string, helps: string, forMen?: string,
 *   avoid: [mistake: string, fix: string][] }} KegelText
 * @type {Record<string, KegelText>}
 */
export const KEGEL_TEXT = {
  breath: {
    name: 'Breathwork',
    short: 'Drop as you breathe in, lift gently as you breathe out.',
    how: [
      'Rest one hand on your belly. Breathe in through your nose for 4 and let the pelvic floor drop.',
      'Breathe out through your mouth for 5 and lift gently.',
      'Let the next breath in open everything again.',
    ],
    feel: 'The floor moving with your breath, down and then up.',
    helps: 'Linking the squeeze to your breath, so you never hold it.',
    avoid: [
      ['Lifting as you breathe in', 'Drop on the way in, lift on the way out.'],
      ['Going for full strength', 'This is the warm-up. Half is plenty.'],
      ['Rushing', 'If you feel dizzy, breathe normally for a moment.'],
    ],
  },
  long: {
    name: 'Long hold',
    short: 'Squeeze, lift and hold. Keep breathing.',
    how: [
      'Breathe out, then tighten as if holding in wind and pee at the same time.',
      'Lift the squeeze up inside you and hold it. Keep breathing.',
      'Let go slowly and rest for as long as you held.',
    ],
    feel: 'A lift inside, then a clear drop when you let go.',
    helps: 'Staying power, and fewer leaks through the day.',
    forMen: 'It trains the slow fibres that help keep blood in, so an erection lasts.',
    avoid: [
      ['Holding your breath', 'Count out loud. If you can talk, you are breathing.'],
      ['Clenching your buttocks or thighs', 'Put a hand on each buttock. They should stay soft.'],
      ['Holding on after it has faded', 'Stop when the lift is gone, and hold for less time next.'],
    ],
  },
  quick: {
    name: 'Quick lifts',
    short: 'Strong and short, then let go fully each time.',
    how: [
      'Squeeze and lift as strongly and quickly as you can.',
      'Hold for one second.',
      'Let go all the way before the next one.',
    ],
    feel: 'Separate pulses, each with its own drop.',
    helps: 'Fast reactions, such as catching a leak.',
    forMen: 'It trains the fast fibres that help you get firm and control when you finish.',
    avoid: [
      ['Letting them run together', 'Wait for the drop. Fewer clean ones beat many blurred ones.'],
      ['Sucking your stomach in', 'Rest a hand on your belly and keep it loose.'],
      ['Bouncing your whole body', 'Nobody watching should see you move.'],
    ],
  },
  half: {
    name: 'Half-strength hold',
    short: 'Only half as strong as you can, for longer.',
    how: [
      'Squeeze as hard as you can once, to know what full strength is.',
      'Now lift to about half of that and hold.',
      'Breathe slowly the whole time, then let go.',
    ],
    feel: 'A light, steady lift that you could keep while talking.',
    helps: 'Endurance, for muscles that work all day.',
    forMen: 'Holding on without going all out is what keeps an erection steady.',
    avoid: [
      ['Creeping up to full strength', 'If you start to shake, ease off.'],
      ['Letting it sink without noticing', 'Check in every few seconds and top it up gently.'],
      ['Tensing your jaw and shoulders', 'Drop your shoulders as you breathe out.'],
    ],
  },
  knack: {
    name: 'Squeeze before a cough',
    short: 'Squeeze first, then give a small cough.',
    how: [
      'Squeeze and lift quickly.',
      'Keep the lift and give one small cough.',
      'Let go fully and take a breath.',
    ],
    feel: 'The lift stays up while you cough, and nothing pushes down.',
    helps: 'Leaks when you cough, sneeze, laugh or lift.',
    avoid: [
      ['Coughing first', 'Squeeze, then cough. The order is the exercise.'],
      ['Bearing down as you cough', 'If you feel a push downwards, cough more softly.'],
      ['Saving it for practice', 'Use it before every real cough, sneeze and heavy lift.'],
    ],
  },
  steps: {
    name: 'Step by step',
    short: 'Go up in three steps, then come down slowly.',
    how: [
      'Think of a lift with three floors. Squeeze a little for the first.',
      'Squeeze more for the second, and fully for the third.',
      'Come down slowly, then let go completely.',
    ],
    feel: 'Three separate levels on the way up, and control on the way down.',
    helps: 'Control: knowing how hard you are squeezing, and letting go when you choose.',
    avoid: [
      ['Going straight to the top', 'Start with a squeeze so light you barely feel it.'],
      ['Dropping all at once', 'Take four slow counts on the way down.'],
      ['Stopping above the ground floor', 'Finish with a breath out and let everything go.'],
    ],
  },
  bridge: {
    name: 'Bridge squeeze',
    short: 'Squeeze, lift your hips, then lower and let go.',
    how: [
      'Lie on your back with your knees bent and feet flat.',
      'Squeeze and lift inside, then raise your hips.',
      'Lower your hips slowly, and let go once you are down.',
    ],
    feel: 'The inner lift first, then your buttocks joining in.',
    helps: 'Strength around the hips, with the pelvic floor working under load.',
    avoid: [
      ['Lifting your hips first', 'Inner squeeze, then hips.'],
      ['Arching your lower back', 'Stop when your body is one line from shoulders to knees.'],
      ['Pushing with your neck', 'Press through your heels and keep your neck loose.'],
    ],
  },
  stand: {
    name: 'Sit to stand squeeze',
    short: 'Squeeze as you stand up, and let go as you sit.',
    how: [
      'Sit near the front of a firm chair with your feet flat.',
      'Squeeze and lift inside, lean forward and stand up.',
      'Sit down slowly, then let go. Hold on to something if you need to.',
    ],
    feel: 'The lift stays on until you are fully up.',
    helps: 'Using the muscles in real life: getting up, climbing stairs and lifting.',
    avoid: [
      ['Holding your breath to get up', 'Breathe out as you stand.'],
      ['Dropping into the chair', 'Take three counts to sit.'],
      ['Letting your knees fall in', 'Keep them in line with your toes.'],
    ],
  },
  thigh: {
    name: 'Inner thigh squeeze',
    short: 'Press a pillow between your knees as you squeeze and lift.',
    how: [
      'Sit tall, or lie down, with a small pillow or rolled towel between your knees.',
      'Squeeze and lift inside, and gently press the pillow. Hold for 5 seconds.',
      'Let go of both fully before the next one.',
    ],
    feel: 'The inner lift first, with light work along your inner thighs.',
    helps: 'Strength around the pelvis, with the thighs helping the pelvic floor.',
    avoid: [
      ['Crushing the pillow', 'Press at about half strength. The lift inside is the main job.'],
      ['Squeezing only your thighs', 'Start inside, then add the knees.'],
      ['Letting go of the pillow but not the lift', 'Check that both have gone soft before you go again.'],
    ],
  },
  squat: {
    name: 'Squat squeeze',
    short: 'Lower loose, then squeeze as you push up to stand.',
    how: [
      'Stand with your feet shoulder-width apart and sit your hips back and down.',
      'Push through your heels, and squeeze and lift inside as you rise.',
      'Hold for 3 to 5 seconds at the top, let go, then lower again.',
    ],
    feel: 'Loose on the way down, and a lift that carries you up.',
    helps: 'A pelvic floor that works under load, in lifting and in sport.',
    avoid: [
      ['Squeezing all the way through', 'Let go at the top, and lower with the muscles loose.'],
      ['Holding your breath as you push', 'Breathe out on the way up.'],
      ['Going too deep, too soon', 'A half squat is enough. Hold on to something if you wobble.'],
    ],
  },
  walk: {
    name: 'Walking squeezes',
    short: 'Walk slowly and lift at half strength for a few steps.',
    how: [
      'Walk at an easy pace, or step on the spot.',
      'Squeeze and lift to about half strength for 5 seconds.',
      'Let go for 5 seconds, and keep walking.',
    ],
    feel: 'A light lift that does not change how you walk.',
    helps: 'Using the muscles while you move, which is when most people need them.',
    avoid: [
      ['Squeezing as hard as you can', 'Half strength. You should be able to chat.'],
      ['Stiff hips or tiny steps', 'Let your arms and hips swing.'],
      ['Forgetting to let go', 'The loose steps count as much as the tight ones.'],
    ],
  },
  fallout: {
    name: 'Single knee fallout',
    short: 'Let one knee open to the side, then lift inside and bring it back.',
    how: [
      'Lie on your back with your knees bent and feet flat.',
      'Breathe in and let one knee open slowly to the side.',
      'Breathe out, lift inside and bring the knee back.',
    ],
    feel: 'Your inner thigh opening, then the lift leading the knee home.',
    helps: 'Hips that move freely while the pelvic floor stays in charge.',
    avoid: [
      ['Your hips rolling with the knee', 'Open only as far as both hips stay level.'],
      ['Dropping the knee', 'Take three slow counts on the way out.'],
      ['Pulling with your thigh alone', 'Lift inside first, then move the knee.'],
    ],
  },
  fallouts: {
    name: 'Double knee fallout',
    short: 'Let both knees open, then lift inside and bring them together.',
    how: [
      'Lie on your back with your knees bent and feet together.',
      'Breathe in and let both knees open to the sides.',
      'Breathe out, lift inside and draw the knees together.',
    ],
    feel: 'The floor widening as the knees open, and lifting as they close.',
    helps: 'Practising the full range: all the way open, then a clean lift.',
    avoid: [
      ['Arching your lower back', 'Keep it heavy on the floor.'],
      ['Forcing your knees down', 'Let them hang. Put cushions under them if it pulls.'],
      ['Squeezing on the way out', 'Open with the muscles loose.'],
    ],
  },
  drive: {
    name: 'Kneeling hip drive',
    short: 'Sit back loose, then squeeze and come up tall.',
    how: [
      'Kneel tall on something soft, with your knees under your hips.',
      'Breathe in and sit your hips back towards your heels.',
      'Breathe out, squeeze and lift inside, and drive your hips up until you are tall.',
    ],
    feel: 'The inner lift and your buttocks finishing the move together.',
    helps: 'Hip power with the pelvic floor joining in at the top.',
    avoid: [
      ['Pushing your hips past straight', 'Stop when shoulders, hips and knees line up.'],
      ['Rounding your back', 'Fold at the hips and keep your chest long.'],
      ['Kneeling on a hard floor', 'Use a mat or a folded towel. Stop if your knees hurt.'],
    ],
  },
  baby: {
    name: 'Mini happy baby',
    short: 'Hold behind your thighs, let your knees open, and breathe.',
    how: [
      'Lie on your back and bring both knees towards your chest.',
      'Hold behind your thighs and let your knees open a little wider than your ribs.',
      'Breathe into your belly and let the pelvic floor drop.',
    ],
    feel: 'A soft opening between your sitting bones.',
    helps: 'Letting go between strong moves, so the muscles can work again.',
    avoid: [
      ['Pulling hard on your legs', 'Let the weight of your legs do it.'],
      ['Lifting your head and shoulders', 'Rest them. Put a pillow under your head if you like.'],
      ['Squeezing out of habit', 'This one is only for letting go.'],
    ],
  },
  lunge: {
    name: 'Low lunge',
    short: 'One knee down, one foot forward. Ease your hips forward.',
    how: [
      'Kneel and bring one foot forward, with the knee above the ankle.',
      'Ease your hips forward until the front of your back hip stretches.',
      'Breathe slowly and let the pelvic floor drop.',
    ],
    feel: 'A gentle pull at the front of the hip of your back leg.',
    helps: 'Loosening hips that sitting has tightened, and releasing after the hip drives.',
    avoid: [
      ['Arching your lower back', 'Tuck your tail under a little.'],
      ['Bouncing', 'Settle in and stay still.'],
      ['Pushing into pain', 'A gentle stretch is enough. Hold on to a chair if you wobble.'],
    ],
  },
  relax: {
    name: 'Reverse Kegel',
    short: 'No squeezing. Breathe into your belly and let the floor drop.',
    how: [
      'Rest a hand on your belly and breathe in through your nose.',
      'Let the pelvic floor drop, as if you were about to start peeing. Do not push.',
      'Breathe out slowly, without squeezing or pushing.',
    ],
    feel: 'A soft drop on every breath in.',
    helps: 'Letting go. A pelvic floor that stays tight can cause pain.',
    forMen: 'Muscles that are always tight can also mean weaker erections and finishing too soon.',
    avoid: [
      ['Breathing into your chest', 'The hand on your belly should move, and your shoulders not.'],
      ['Pushing down to relax', 'Let it drop by itself.'],
      ['Skipping it', 'Letting go is half of the training.'],
    ],
  },
};

const option = ([value, [label, detail]]) => ({ value, label, detail });
const options = (record) => Object.entries(record).map(option);

/** Keys of the answers below are stored in `profile.care`, so never rename them. */
export const AGE_OPTIONS = options({
  a18: ['18 to 29'],
  a30: ['30 to 39'],
  a40: ['40 to 49'],
  a50: ['50 to 59'],
  a60: ['60 or over'],
});
export const NOW_OPTIONS = options({
  fade: ['They start well, then fade'],
  soft: ['They are not as firm as I want'],
  varies: ['It changes from day to day'],
  rare: ['I rarely or never get one'],
});
export const MORNING_OPTIONS = options({
  yes: ['Yes, most weeks'],
  less: ['Less than I used to'],
  no: ['Hardly ever'],
});
export const LEAK_OPTIONS = options({
  cough: ['When I cough, laugh, lift or run'],
  urge: ['When I suddenly need to go'],
  drip: ['A few drops after I have finished'],
});

export const FOCUS_TEXT = {
  fade: 'staying firm for longer',
  soft: 'firmer erections',
  varies: 'steady erections and less tension',
  rare: 'building from the basics, with your GP',
  finish: 'control over when you finish',
  cough: 'no leaks when you cough or lift',
  urge: 'calming a sudden urge',
  drip: 'no drops afterwards',
};

const MONTH_3 = {
  erect: 'Firmer erections are a realistic goal by now, if the cause is one that training can help.',
  finish: 'More control over when you finish.',
  leaks: 'Fewer leaks are a realistic goal by now.',
  other: 'A stronger, quicker squeeze that you can find anywhere.',
};

/** The levels in domain/practice.js, in the same order. The weeks are for somebody who practises daily. */
export const PLAN_PHASES = [
  {
    name: 'Foundation',
    weeks: 'Weeks 1 to 2',
  },
  { name: 'Endurance', weeks: 'Weeks 3 to 4' },
  {
    name: 'Strength',
    weeks: 'Weeks 5 to 8',
  },
  {
    name: 'Everyday strength',
    weeks: 'Weeks 9 to 12',
  },
  {
    name: 'Keep it',
    weeks: 'After week 12',
  },
];

const WEEK_8 = {
  erect: 'Some men start to notice firmer erections around now.',
  finish: 'You can tell tight from loose, which is where control starts.',
  leaks: 'Some people start to notice fewer leaks around now.',
  other: 'You can find the squeeze in any position.',
};
const forAims = (texts, aims) => {
  const goals = Object.keys(texts).filter((key) => aims.includes(key));
  return (goals.length ? goals : ['other']).map((key) => texts[key]).join(' ');
};

/** What to do for each milestone, and what it gives. The days are MILESTONE_DAYS in domain/kegels.js. */
export const getMilestones = ({ aims = [] }) => [
  {
    name: 'Breathe and let go',
    todo: 'Start each round with the breathwork, and feel the floor drop before you squeeze.',
    result: 'You can relax these muscles on purpose. Everything after this needs it.',
  },
  {
    name: 'Find and hold',
    todo: 'Rounds lying down, with holds of 3 to 5 seconds. Try the full routine once.',
    result: 'A clear lift without your belly, buttocks or breath joining in.',
  },
  {
    name: 'Endurance',
    todo: 'Rounds sitting, 8 holds of 5 seconds. The full routine twice a week.',
    result: 'Eight steady holds in a row without fading.',
  },
  {
    name: 'Strength',
    todo: 'Rounds standing, 10 holds of 7 to 10 seconds. The full routine twice a week.',
    result: `You hold for 10 seconds. ${forAims(WEEK_8, aims)}`,
  },
  {
    name: 'Everyday strength',
    todo: 'Full holds standing or walking, and a squeeze before you stand up or lift. The full routine twice a week.',
    result: forAims(MONTH_3, aims),
  },
  {
    name: 'Keep it',
    todo: 'Two rounds a day, and the full routine once a week.',
    result: 'The full benefit. Like any muscle, it fades if you stop.',
  },
];

/** Why this can work for erections at all. */
export const HOW_IT_WORKS =
  'Two pelvic floor muscles wrap around the base of the penis. When they tighten they press on the veins, which helps to keep blood in.';

/** What trials found. The sources are in docs/health-rules.md. */
export const PROOF = {
  erect:
    'In a trial of 55 men with erection problems, 40 in 100 had normal erections again after 6 months of training and healthier habits. About 35 more improved, and 25 did not.',
  finish:
    'In a study of 40 men who had always finished too soon, 33 gained control in 12 weeks. They trained with a physiotherapist and machines, so expect less on your own.',
  leaks:
    'Across trials in women with leaks, 67 in 100 were cured or better with training, against 29 in 100 without.',
};
/** The trials on leaks were in women, so men are not shown their numbers. */
export const getProof = ({ sex, aims = [] }) =>
  Object.keys(PROOF)
    .filter((key) => aims.includes(key) && (key !== 'leaks' || sex !== 'm'))
    .map((key) => PROOF[key]);

const NEED_TIPS = {
  fade: 'This is the pattern that training suits best. When an erection starts to fade, try a few quick lifts. These muscles help keep blood in.',
  soft: 'Give full strength on the quick lifts, as long as you let go fully between them.',
  varies: 'Tiredness, alcohol and worry change erections from day to day. So does expecting it to go wrong.',
  finish:
    'Practise coming down slowly in Step by step. Feeling the difference between tight and loose is where control starts.',
  urge: 'When the urge hits, stop, stand still and do five quick lifts. Walk to the toilet once it eases.',
  drip: 'After you pee, squeeze once strongly before you walk away. It clears the last drops.',
};
const MORNING_TIPS = {
  yes: 'You still wake with erections, a good sign for your blood flow and nerves. Stress and tiredness may play a part.',
};
const AGE_TIPS = {
  a18: 'At your age, stress, sleep, alcohol and some medicines are common causes. A GP can help you find yours.',
  a30: 'At your age, stress, sleep, alcohol and some medicines are common causes. A GP can help you find yours.',
};
const HEALTH_CHECK =
  'From 40 to 74 you may be able to get a free NHS Health Check. It looks at your heart, and your erections depend on it.';

/** What the answers mean, one line each. */
export function getKegelTips(care) {
  const hasErectionAim = care.aims?.includes('erect');
  return [
    ...getKegelNeeds(care).map((need) => NEED_TIPS[need]),
    ...(hasErectionAim
      ? [
          MORNING_TIPS[care.morning],
          AGE_TIPS[care.age],
          ['a40', 'a50', 'a60'].includes(care.age) && HEALTH_CHECK,
        ]
      : []),
  ].filter(Boolean);
}

/** For answers that a GP should hear about first. */
export const needsErectionCheck = ({ aims = [], now, morning }) =>
  aims.includes('erect') && (now === 'rare' || ['no', 'less'].includes(morning));
export const ERECTION_CHECK = {
  title: 'Book a GP appointment as well',
  body: 'Few erections, even in the morning, can be an early sign of heart disease or diabetes, or come from a medicine. Start training now, but do not wait to be checked. There are treatments that work.',
};
