/**
 * How each yoga pose is done, and how it looks. The drawings use the format explained in movements.js: the
 * figure moves from the first pose into the second and stays there.
 *
 * @typedef {object} PoseText
 * @property {string} name
 * @property {string} how What to do, in one or two sentences.
 * @property {string} easier What to change when it is too much.
 * @property {string[]} muscles What it stretches or works, for the drawing.
 * @property {import('./movements.js').Movement} movement
 */
import { MOVEMENTS } from './movements.js';

const STAND = { h: [100, 76], t: 90, f: [100, 146] };
const ARMS_DOWN = [-92, -84];
const ALL_FOURS = { h: [94, 107], t: 3, f: [60, 143], a: [142, 146], toe: 200 };
const FRONT = { h: [120, 76], sho: [120, 32], f: [130, 146] };
const SIT_FRONT = { h: [120, 134], sho: [120, 91], toe: 180 };
/** Seen from the front, near leg then far leg, as thigh and shin angles. */
const crossed = (thigh, shin) => [
  [thigh, shin],
  [180 - thigh, 180 - shin],
];
const ON_BACK = { h: [112, 143], t: 180, f: [146, 146] };
const FACE_DOWN = { h: [104, 142], t: 2, f: [34, 144], toe: 180 };

const still = (from, to, extra = {}) => ({ poses: [from, to], steps: ['', ''], slow: 'back', ...extra });

/** @type {Record<string, PoseText>} */
export const POSE_TEXT = {
  seat: {
    name: 'Easy seat',
    how: 'Sit tall with your legs crossed and hands on your knees. Breathe in for four and out for four.',
    easier: 'Sit on a cushion, or on a chair with both feet flat.',
    muscles: ['Core'],
    movement: still(
      { ...SIT_FRONT, sho: [120, 93], l: crossed(12, 206), a: [158, 126] },
      { ...SIT_FRONT, l: crossed(12, 206), a: [158, 126] },
      { view: 'front' },
    ),
  },
  mountain: {
    name: 'Mountain with arms up',
    how: 'Stand with your feet under your hips. Reach up, and let your shoulders drop away from your ears.',
    easier: 'Keep your hands on your hips.',
    muscles: ['Shoulders', 'Core'],
    movement: still({ ...STAND, j: ARMS_DOWN }, { ...STAND, j: [86, 90] }, { zoom: 0.84 }),
  },
  sidebend: {
    name: 'Standing side bend',
    how: 'Reach one arm up and over. Keep both feet heavy and your chest facing forward.',
    easier: 'Slide the lower hand down your leg and keep the top hand on your hip.',
    muscles: ['Core', 'Back'],
    movement: still(
      { ...FRONT, a: [142, 76] },
      {
        ...FRONT,
        sho: [131, 35],
        a: [
          [146, 80],
          [106, -8],
        ],
      },
      { view: 'front', zoom: 0.84 },
    ),
  },
  chest: {
    name: 'Standing chest opener',
    how: 'Clasp your hands behind you, draw your shoulder blades together and lift your chest.',
    easier: 'Hold a towel between your hands, or rest them on your lower back.',
    muscles: ['Chest', 'Shoulders'],
    movement: still({ ...STAND, j: ARMS_DOWN }, { ...STAND, t: 96, n: 112, j: [-138, -122] }),
  },
  halflift: {
    name: 'Flat back, hands on thighs',
    how: 'Hinge at your hips with soft knees. Press your hands into your thighs and make your back long.',
    easier: 'Hinge less, or hold the back of a chair.',
    muscles: ['Hamstrings', 'Back'],
    movement: still({ ...STAND, a: [104, 78] }, { ...STAND, h: [84, 82], t: 14, n: 10, a: [101, 108] }),
  },
  fold: {
    name: 'Standing forward fold',
    how: 'Fold from your hips with soft knees. Let your head and arms hang.',
    easier: 'Bend your knees more, or rest your hands on a chair.',
    muscles: ['Hamstrings', 'Back'],
    movement: still({ ...STAND, a: [104, 78] }, { ...STAND, h: [92, 80], t: -46, n: -74, a: [126, 146] }),
  },
  downdog: {
    name: 'Downward dog',
    how: 'From hands and knees, lift your hips up and back. Bend your knees as much as you like.',
    easier: 'Put your hands on a chair or a wall, or stay in child’s pose.',
    muscles: ['Hamstrings', 'Calves', 'Shoulders'],
    movement: still(
      { ...ALL_FOURS, a: [162, 146] },
      {
        h: [106, 86],
        t: -32,
        n: -58,
        f: [68, 146],
        a: [172, 146],
        toe: 330,
      },
    ),
  },
  chair: {
    name: 'Chair',
    how: 'Sit back as if onto a chair, weight in your heels, and reach your arms forward and up.',
    easier: 'Sit back only a little, with your hands on your hips.',
    muscles: ['Quads', 'Glutes'],
    movement: still({ ...STAND, j: ARMS_DOWN }, { ...STAND, h: [78, 104], t: 66, j: [40, 44] }),
  },
  warrior: {
    name: 'Warrior two',
    how: 'Step wide and bend your front knee over your ankle. Reach both arms out and look past your front hand.',
    easier: 'Take a shorter step and bend your knee less.',
    muscles: ['Quads', 'Glutes', 'Shoulders'],
    movement: still(
      {
        h: [94, 88],
        t: 90,
        f: [
          [142, 146],
          [54, 146],
        ],
        j: [
          [-80, -80],
          [-100, -100],
        ],
      },
      {
        h: [100, 106],
        t: 90,
        f: [
          [142, 146],
          [44, 146],
        ],
        j: [
          [0, 0],
          [-180, -180],
        ],
      },
    ),
  },
  tree: {
    name: 'Tree',
    how: 'Stand on one leg with the other foot on your calf or inner thigh, never on the knee.',
    easier: 'Keep your toes on the floor, or a hand on the wall.',
    muscles: ['Glutes', 'Calves'],
    movement: still(
      { ...FRONT, f: [124, 146], a: [138, 74] },
      {
        ...FRONT,
        f: [
          [122, 146],
          [116, 126],
        ],
        a: [124, 44],
      },
      { view: 'front' },
    ),
  },
  squat: {
    name: 'Deep squat',
    how: 'Feet wide, toes turned out. Sink down as far as is comfortable and let your hips and belly soften.',
    easier: 'Sit on a low stool or a stack of cushions.',
    muscles: ['Glutes', 'Quads'],
    movement: still({ ...STAND, a: [122, 56] }, { ...STAND, h: [80, 126], t: 62, a: [122, 100] }),
  },
  catcow: {
    name: 'Cat and cow',
    how: 'On hands and knees. Breathe in as you lift your chest and tail, and out as you round your back.',
    easier: 'Fold a towel under your knees, or do it sitting on a chair.',
    muscles: ['Back', 'Core'],
    movement: still(
      { ...ALL_FOURS, h: [94, 109], t: -3, n: -55 },
      { ...ALL_FOURS, t: 5, n: 48 },
      { flows: true },
    ),
  },
  birddog: {
    name: 'Bird dog',
    how: 'From hands and knees, reach one leg back and the opposite arm forward. Keep your hips level.',
    easier: 'Lift only the leg, or only the arm.',
    muscles: ['Core', 'Glutes', 'Back'],
    movement: MOVEMENTS.bdog,
  },
  child: {
    name: 'Child’s pose',
    how: 'Sit back on your heels, stretch your arms forward and let your forehead rest.',
    easier: 'Put a cushion under your hips and one under your forehead, with your knees wide.',
    muscles: ['Back', 'Glutes'],
    movement: still(
      { ...ALL_FOURS, a: [160, 146] },
      {
        h: [76, 122],
        t: -9,
        n: -16,
        f: [64, 143],
        a: [164, 146],
        toe: 200,
      },
    ),
  },
  lunge: {
    name: 'Low lunge',
    how: 'Back knee down, front foot forward. Ease your hips forward until the front of your back hip stretches.',
    easier: 'Put a cushion under your knee and your hands on your front thigh.',
    muscles: ['Quads', 'Glutes'],
    movement: still(
      {
        h: [94, 108],
        t: 88,
        f: [
          [136, 146],
          [50, 143],
        ],
        j: [-60, -20],
        toe: [0, 200],
      },
      {
        h: [104, 113],
        t: 94,
        f: [
          [136, 146],
          [50, 143],
        ],
        j: [82, 88],
        toe: [0, 200],
      },
    ),
  },
  runner: {
    name: 'Half split',
    how: 'From a low lunge, sit your hips back and straighten your front leg. Fold with a long back.',
    easier: 'Keep a bend in your front knee and rest your hands on books.',
    muscles: ['Hamstrings', 'Calves'],
    movement: still(
      {
        h: [96, 110],
        t: 70,
        f: [
          [142, 144],
          [50, 143],
        ],
        a: [138, 100],
        toe: [30, 200],
      },
      {
        h: [80, 112],
        t: 32,
        n: 26,
        f: [
          [142, 144],
          [50, 143],
        ],
        a: [138, 128],
        toe: [70, 200],
      },
    ),
  },
  sphinx: {
    name: 'Sphinx',
    how: 'Lie on your front with your forearms down. Press them lightly and lengthen your chest forward.',
    easier: 'Move your elbows further forward so you lift less.',
    muscles: ['Back', 'Core'],
    movement: still({ ...FACE_DOWN, j: [-14, 4] }, { ...FACE_DOWN, t: 27, n: 46, j: [-94, 0] }),
  },
  locust: {
    name: 'Locust',
    how: 'Lie on your front with your arms by your sides. Lift your chest and legs a little and keep breathing.',
    easier: 'Lift only your chest and keep your feet down.',
    muscles: ['Back', 'Glutes', 'Hamstrings'],
    movement: still(
      { ...FACE_DOWN, j: [180, 180] },
      { ...FACE_DOWN, t: 15, n: 20, f: [35, 131], j: [186, 184] },
    ),
  },
  bridge: {
    name: 'Bridge',
    how: 'Lie on your back with your knees bent. Press your feet down and lift your hips.',
    easier: 'Lift halfway, or rest your hips on a firm cushion.',
    muscles: ['Glutes', 'Hamstrings'],
    movement: still(
      { ...ON_BACK, a: [115, 147] },
      { ...ON_BACK, h: [108, 122], t: 208, n: 182, a: [115, 147] },
    ),
  },
  knees: {
    name: 'Knees to chest',
    how: 'Lie on your back and hug your knees in. Rock gently from side to side if it feels good.',
    easier: 'Hold behind your thighs, or bring in one knee at a time.',
    muscles: ['Back', 'Glutes'],
    movement: still({ ...ON_BACK, a: [104, 122] }, { ...ON_BACK, f: [122, 104], a: [104, 116], toe: 40 }),
  },
  hamstring: {
    name: 'Lying hamstring stretch',
    how: 'Lie on your back and raise one leg. Hold behind your thigh and straighten the knee until it stretches.',
    easier: 'Loop a towel around your foot, and keep the knee bent.',
    muscles: ['Hamstrings', 'Calves'],
    movement: still(
      {
        ...ON_BACK,
        f: [
          [140, 98],
          [182, 145],
        ],
        a: [104, 118],
        toe: [60, 70],
      },
      {
        ...ON_BACK,
        f: [
          [122, 73],
          [182, 145],
        ],
        a: [107, 116],
        toe: [140, 70],
      },
    ),
  },
  wall: {
    name: 'Legs up the wall',
    how: 'Lie on your back with your legs resting up a wall and your arms loose. Let your breath slow down.',
    easier: 'Rest your calves on a chair with your knees bent.',
    muscles: ['Hamstrings'],
    movement: still(
      { h: [148, 143], t: 180, f: [156, 84], a: [151, 147], toe: 95 },
      { h: [148, 143], t: 180, f: [156, 73], a: [151, 147], toe: 95 },
      { props: [['line', 162, 150, 162, 30]] },
    ),
  },
  seatfold: {
    name: 'Seated forward fold',
    how: 'Sit with your legs out in front. Lead with your chest and fold until your hamstrings stretch.',
    easier: 'Bend your knees, or sit on a cushion.',
    muscles: ['Hamstrings', 'Back'],
    movement: still(
      { h: [76, 141], t: 90, f: [146, 144], a: [108, 128], toe: 80 },
      { h: [76, 141], t: 40, n: 22, f: [146, 144], a: [142, 138], toe: 80 },
    ),
  },
  butterfly: {
    name: 'Butterfly',
    how: 'Sit with the soles of your feet together and let your knees fall open.',
    easier: 'Sit on a cushion and rest your knees on two more.',
    muscles: ['Glutes'],
    movement: still(
      { ...SIT_FRONT, l: crossed(14, 208), a: [126, 140] },
      { ...SIT_FRONT, sho: [120, 95], l: crossed(-6, 193), a: [126, 142] },
      { view: 'front' },
    ),
  },
  rest: {
    name: 'Rest',
    how: 'Lie down, let your arms and legs go heavy, and breathe slowly. Stay as long as you like.',
    easier: 'Put a cushion under your knees, or lie on your side.',
    muscles: [],
    movement: still(
      { h: [116, 143], t: 180, f: [186, 145], a: [119, 147], toe: 60 },
      { h: [116, 143], t: 181, f: [186, 145], a: [119, 147], toe: 60 },
    ),
  },
};

const SIT_TO_STAND = still(
  { h: [88, 112], t: 82, f: [124, 146], a: [116, 106] },
  { h: [120, 77], t: 90, f: [124, 146], a: [138, 74] },
  { props: [['bench', 64, 119, 46]] },
);

const WALKING = still(
  {
    h: [110, 77],
    t: 88,
    f: [
      [92, 146],
      [128, 146],
    ],
    j: [
      [-72, -40],
      [-112, -92],
    ],
  },
  {
    h: [110, 77],
    t: 88,
    f: [
      [130, 146],
      [90, 146],
    ],
    j: [
      [-112, -92],
      [-72, -40],
    ],
  },
  { flows: true },
);

/** The pelvic floor exercises that move the whole body, by the names in domain/kegels.js. */
export const KEGEL_MOVEMENTS = {
  bridge: POSE_TEXT.bridge.movement,
  stand: SIT_TO_STAND,
  squat: still({ h: [78, 106], t: 62, f: [100, 146], j: [6, 6] }, { ...STAND, j: ARMS_DOWN }),
  walk: WALKING,
  lunge: POSE_TEXT.lunge.movement,
  // Kneeling: the thigh swings over the knee, and the shin stays on the floor.
  drive: still(
    { h: [76, 120], t: 52, l: [-38, 180, 180], j: [-40, 0] },
    { h: [104, 106], t: 90, l: [-90, 180, 180], j: ARMS_DOWN },
  ),
};

/** Where a round of Kegels is done, by the names in domain/practice.js. */
export const POSITION_MOVEMENTS = {
  lying: still({ ...ON_BACK, a: [115, 147] }, { ...ON_BACK, a: [115, 147] }),
  // Seen from above, so there is no floor line.
  side: still(
    { h: [128, 100], t: 180, l: [62, -58], a: [112, 74], toe: 0 },
    { h: [128, 100], t: 180, l: [62, -58], a: [112, 74], toe: 0 },
    { hasNoFloor: true },
  ),
  sitting: still(
    { h: [100, 112], t: 90, f: [134, 146], a: [130, 108] },
    { h: [100, 112], t: 90, f: [134, 146], a: [130, 108] },
    { props: [['bench', 76, 119, 46]] },
  ),
  chair: SIT_TO_STAND,
  standing: still({ ...STAND, j: ARMS_DOWN }, { ...STAND, j: ARMS_DOWN }),
  moving: WALKING,
};
