/**
 * How each exercise looks, as two poses the demo moves between. Seen from the side, facing right, on a
 * 240 × 160 stage with the floor at 150. Angles are in degrees: 0 is right, 90 is up.
 *
 * @typedef {object} Pose
 * @property {[number, number]} h Hip.
 * @property {number} t Angle from hip to shoulder.
 * @property {Point|Point[]} [f] Ankles, near then far.
 * @property {[number, number]} [l] Near leg by angle instead: thigh, then shin.
 * @property {Point|Point[]} [a] Hands on the stage, near then far.
 * @property {Point|Point[]} [s] Hands measured from the shoulder.
 * @property {[number, number]|[number, number][]} [j] Arms by angle instead: upper arm, then forearm.
 * @property {number|number[]} [toe] Which way the feet point.
 * @property {number} [n] Angle of the head, when it does not follow the back.
 *
 * @typedef {object} Movement
 * @property {[Pose, Pose]} poses
 * @property {[string, string]} steps What to do on the way there, and on the way back.
 * @property {'there'|'back'} slow Which half is lowering, so it takes longer.
 * @property {'front'|'above'} [view]
 * @property {Array} [props] Equipment: see ui/components/equipment.js.
 * @property {number} [e] Which way the elbows bend.
 * @property {number} [zoom]
 */

const STAND = { h: [100, 76], t: 90, f: [100, 146] };
const HANG = [3, 46];
const LIE = { h: [112, 104], t: 180, f: [140, 146] };
const BENCH = ['bench', 28, 112, 92];
const SEATED = { h: [80, 112], t: 92, f: [112, 146] };
const SEAT = [
  ['bench', 58, 120, 40],
  ['line', 70, 118, 68, 58],
];
const PLANK_UP = { h: [104.5, 116.5], t: 19.3, f: [37.5, 140], a: [146, 146], toe: -80 };
const PLANK_DOWN = { h: [106, 135], t: 4, f: [36, 140], a: [146, 146], toe: -80 };
const PRONE = { h: [110, 104], t: 0, a: [166, 128], toe: 180 };
const FROM_ABOVE = { h: [120, 88], sho: [120, 44], f: [126, 156], toe: -90 };
const FRONT = { h: [120, 76], sho: [120, 32], f: [130, 146] };

const hinge = (prop) => ({
  poses: [
    { ...STAND, s: [4, 46] },
    { ...STAND, h: [80, 84], t: 20, a: [107, 112] },
  ],
  steps: ['Push your hips back', 'Squeeze your glutes and stand'],
  slow: 'there',
  props: [prop],
});
const lunge = (hands, props) => ({
  poses: [
    {
      h: [122, 76],
      t: 90,
      f: [
        [124, 146],
        [118, 146],
      ],
      s: hands,
    },
    {
      h: [104, 108],
      t: 84,
      f: [
        [126, 146],
        [62, 138],
      ],
      s: hands,
      toe: [0, -70],
    },
  ],
  steps: ['Step back and lower straight down', 'Push through your front foot'],
  slow: 'there',
  props,
});
const stepUp = (hands, props) => ({
  zoom: 0.8,
  poses: [
    {
      h: [104, 78],
      t: 82,
      f: [
        [136, 122],
        [98, 146],
      ],
      s: hands,
    },
    {
      h: [136, 52],
      t: 90,
      f: [
        [136, 122],
        [132, 122],
      ],
      s: hands,
    },
  ],
  steps: ['Drive through your front foot', 'Lower yourself slowly'],
  slow: 'back',
  props: [['box', 122, 126, 52, 24], ...props],
});
const hang = (props) => ({
  zoom: 0.86,
  poses: [
    { h: [118, 104], t: 90, f: [96, 142], a: [121, 14], toe: -120 },
    { h: [114, 69], t: 90, f: [90, 107], a: [121, 14], toe: -120 },
  ],
  steps: ['Drive your elbows down', 'Lower to a full hang'],
  slow: 'back',
  props: [['fixed-bar', 121, 14], ...props],
});
const calfRaise = (arms, props, far) => ({
  zoom: 0.82,
  poses: [
    { h: [103, 68], t: 90, f: far ? [[103, 138], far[0]] : [103, 138], toe: 16, ...arms },
    { h: [107, 53], t: 90, f: far ? [[107, 123], far[1]] : [107, 123], toe: -58, ...arms },
  ],
  steps: ['Rise as high as you can, and pause', 'Lower until you feel a stretch'],
  slow: 'back',
  props: [['box', 110, 137, 46, 13], ...props],
});
const curl = (props) => ({
  poses: [
    { ...STAND, j: [-90, -84] },
    { ...STAND, j: [-84, 62] },
  ],
  steps: ['Curl up, elbows still', 'Lower for two seconds'],
  slow: 'back',
  props,
});
const press = (prop) => ({
  poses: [
    { ...LIE, a: [70, 58] },
    { ...LIE, a: [79, 91] },
  ],
  steps: ['Lower to your chest', 'Press up'],
  slow: 'there',
  props: [BENCH, prop],
});
const legCurl = (floor, props) => {
  const body = floor ? { ...PRONE, h: [110, 140], a: [200, 143] } : PRONE;
  return {
    poses: [
      { ...body, l: [180, 180] },
      { ...body, l: [180, 78] },
    ],
    steps: ['Curl your heels up', 'Take three seconds to return'],
    slow: 'back',
    props,
  };
};
const bridge = (props, far) => ({
  poses: [
    { h: [106, 141], t: 180, f: far ? [[142, 146], far[0]] : [142, 146], a: [107, 145] },
    { h: [100, 119], t: 210, f: far ? [[142, 146], far[1]] : [142, 146], a: [107, 145] },
  ],
  steps: ['Push through your heels and squeeze', 'Lower slowly'],
  slow: 'back',
  props,
});
const seatedPress = (prop) => ({
  poses: [
    { ...SEATED, s: [9, -4] },
    { ...SEATED, s: [4, -45] },
  ],
  steps: ['Press overhead', 'Lower to ear height'],
  slow: 'back',
  props: [...SEAT, prop],
});

/** @type {Record<string, Movement>} */
export const MOVEMENTS = {
  // Squat
  bsq: {
    poses: [
      { ...STAND, t: 86, s: [3, 5] },
      { ...STAND, h: [74, 112], t: 57, s: [3, 5] },
    ],
    steps: ['Sit down and back', 'Push the floor away'],
    slow: 'there',
    props: [
      ['rack', 136, 44],
      ['barbell', 'sho', -4, -2],
    ],
  },
  legp: {
    poses: [
      { h: [80, 128], t: 140, f: [128, 82], a: [84, 134], toe: 135 },
      { h: [80, 128], t: 140, f: [110, 98], a: [84, 134], toe: 135 },
    ],
    steps: ['Lower until your hips are about to tuck', 'Press, without locking your knees'],
    slow: 'there',
    props: [
      ['line', 96, 138, 36, 88],
      ['bench', 72, 138, 34],
      ['rail', 92, 124, 186, 36],
      ['platform', 'foot', 135],
    ],
  },
  hack: {
    poses: [
      { h: [117, 81], t: 110, f: [140, 146], s: [8, 8] },
      { h: [126, 107], t: 110, f: [140, 146], s: [8, 8] },
    ],
    steps: ['Lower with your back on the pad', 'Push through your whole foot'],
    slow: 'there',
    props: [['line', 78, 14, 124, 146], ['back-pad']],
  },
  gsq: {
    poses: [
      { ...STAND, s: [14, 12] },
      { ...STAND, h: [78, 114], t: 70, s: [14, 12] },
    ],
    steps: ['Sit down between your knees', 'Stand up tall'],
    slow: 'there',
    props: [['dumbbell', 'hand', 90]],
  },
  sumo: {
    view: 'front',
    poses: [
      { h: [120, 80], sho: [120, 36], f: [152, 142], a: [123, 80] },
      { h: [120, 108], sho: [120, 66], f: [152, 142], a: [123, 111] },
    ],
    steps: ['Lower, knees out over your toes', 'Stand and squeeze your glutes'],
    slow: 'there',
    props: [['dumbbell', 'middle', 90]],
  },
  tsq: {
    poses: [
      { ...STAND, s: [20, 38] },
      { ...STAND, h: [76, 113], t: 60, s: [45, 2] },
    ],
    steps: ['Three seconds down, then pause', 'Stand up'],
    slow: 'there',
  },
  boxsq: {
    poses: [
      { ...STAND, s: [20, 38] },
      { ...STAND, h: [70, 107], t: 62, s: [45, 2] },
    ],
    steps: ['Sit back to touch the chair', 'Stand without rocking'],
    slow: 'there',
    props: [
      ['bench', 44, 116, 36],
      ['line', 46, 116, 42, 74],
    ],
  },
  lext: {
    poses: [
      { ...SEATED, h: [84, 110], l: [0, -98], a: [82, 122] },
      { ...SEATED, h: [84, 110], l: [0, -6], a: [82, 122] },
    ],
    steps: ['Straighten your knees and squeeze', 'Lower slowly'],
    slow: 'back',
    props: [
      ['bench', 60, 118, 56],
      ['line', 74, 116, 70, 58],
      ['roller', 'foot'],
    ],
  },

  // Horizontal push
  bench: { ...press(['barbell', 'hand', 0, 0]), props: [['rack', 46, 62], BENCH, ['barbell', 'hand', 0, 0]] },
  dbp: press(['dumbbell', 'hand', 0]),
  cpress: {
    poses: [
      { ...SEATED, a: [93, 74] },
      { ...SEATED, a: [124, 72] },
    ],
    steps: ['Press forward', 'Return until your hands reach your chest'],
    slow: 'back',
    props: [...SEAT, ['handle', 'hand', 150, 20]],
  },
  idbp: {
    poses: [
      { h: [112, 114], t: 148, f: [142, 146], a: [78, 45] },
      { h: [112, 114], t: 148, f: [142, 146], a: [90, 80] },
    ],
    steps: ['Lower to your upper chest', 'Press up'],
    slow: 'there',
    props: [
      ['bench', 96, 122, 34],
      ['line', 104, 124, 58, 95],
      ['dumbbell', 'hand', 0],
    ],
  },
  pushup: {
    poses: [PLANK_UP, PLANK_DOWN],
    steps: ['Lower as one straight line', 'Push the floor away'],
    slow: 'there',
  },
  ipush: {
    poses: [
      { h: [110.5, 98], t: 36.2, f: [53, 140], a: [156, 112], toe: -80 },
      { h: [120.3, 117.2], t: 18.8, f: [53, 140], a: [156, 112], toe: -80 },
    ],
    steps: ['Lower your chest to the edge', 'Push away'],
    slow: 'there',
    props: [['box', 146, 116, 56, 34]],
  },
  fpush: {
    poses: [
      { h: [106, 104], t: 4, f: [40, 108], a: [152, 146], toe: -60 },
      { h: [109.3, 123.4], t: -12.5, f: [40, 108], a: [152, 146], toe: -60 },
    ],
    steps: ['Lower until your nose nearly touches', 'Push up'],
    slow: 'there',
    props: [['box', 22, 118, 40, 32]],
  },

  // Vertical push
  ohp: {
    zoom: 0.8,
    poses: [
      { ...STAND, s: [11, -1] },
      { ...STAND, s: [3, -46] },
    ],
    steps: ['Press close to your face', 'Lower to your collarbone'],
    slow: 'back',
    props: [['barbell', 'hand', 0, 0]],
  },
  mohp: seatedPress(['handle', 'hand', 150, 20]),
  dohp: seatedPress(['dumbbell', 'hand', 0]),
  hkp: {
    poses: [
      {
        h: [96, 106],
        t: 90,
        f: [
          [126, 146],
          [60, 143],
        ],
        s: [9, -4],
        toe: [0, -100],
      },
      {
        h: [96, 106],
        t: 90,
        f: [
          [126, 146],
          [60, 143],
        ],
        s: [3, -45],
        toe: [0, -100],
      },
    ],
    steps: ['Press overhead, ribs down', 'Lower to ear height'],
    slow: 'back',
    props: [['dumbbell', 'hand', 0]],
  },
  ngp: {
    poses: [
      { h: [112, 141], t: 180, f: [146, 146], a: [70, 95] },
      { h: [112, 141], t: 180, f: [146, 146], a: [87, 121] },
    ],
    steps: ['Lower until your elbows touch the floor', 'Press up'],
    slow: 'there',
    props: [['dumbbell', 'hand', 0]],
  },
  pike: {
    poses: [
      { h: [96, 78], t: -40, f: [70, 141], a: [150, 146], toe: -70 },
      { h: [104, 88], t: -55, f: [70, 141], a: [150, 146], toe: -70 },
    ],
    steps: ['Lower your head in front of your hands', 'Press back up'],
    slow: 'there',
  },
  cgpu: {
    poses: [PLANK_UP, PLANK_DOWN],
    steps: ['Lower with elbows brushing your ribs', 'Push the floor away'],
    slow: 'there',
  },

  // Horizontal pull
  crow: {
    poses: [
      { h: [80, 120], t: 78, f: [138, 130], a: [133, 91], toe: 80 },
      { h: [80, 120], t: 94, f: [138, 130], a: [93, 101], toe: 80 },
    ],
    steps: ['Pull to your lower ribs, and pause', 'Let your arms go long'],
    slow: 'back',
    props: [
      ['bench', 58, 128, 52],
      ['platform', 'foot', 80],
      ['cable', 206, 104],
    ],
  },
  csrow: {
    poses: [
      { h: [84, 108], t: 58, f: [70, 146], a: [110, 116] },
      { h: [84, 108], t: 58, f: [70, 146], a: [98, 90] },
    ],
    steps: ['Drive your elbows back', 'Lower until your arms are straight'],
    slow: 'back',
    props: [
      ['line', 98, 116, 124, 74],
      ['line', 112, 98, 126, 150],
      ['dumbbell', 'hand', 0],
    ],
  },
  bbrow: {
    poses: [
      { h: [80, 84], t: 28, f: [100, 146], a: [112, 108] },
      { h: [80, 84], t: 28, f: [100, 146], a: [104, 84] },
    ],
    steps: ['Pull to your lower ribs', 'Lower with a flat back'],
    slow: 'back',
    props: [['barbell', 'hand', 0, 0]],
  },
  drow: {
    poses: [
      {
        h: [84, 84],
        t: 18,
        f: [
          [78, 146],
          [94, 146],
        ],
        a: [
          [127, 116],
          [140, 104],
        ],
      },
      {
        h: [84, 84],
        t: 18,
        f: [
          [78, 146],
          [94, 146],
        ],
        a: [
          [102, 86],
          [140, 104],
        ],
      },
    ],
    steps: ['Pull the dumbbell to your hip', 'Lower until your arm is straight'],
    slow: 'back',
    props: [
      ['bench', 122, 108, 66],
      ['dumbbell', 'near-hand', 0],
    ],
  },
  irow: {
    poses: [
      { h: [134.9, 126], t: 167, f: [204, 142], a: [100, 70], toe: 90 },
      { h: [142.7, 106.2], t: 149.7, f: [204, 142], a: [100, 70], toe: 90 },
    ],
    steps: ['Pull your chest to the bar', 'Lower with a straight body'],
    slow: 'back',
    props: [['fixed-bar', 100, 70]],
  },
  swim: {
    view: 'above',
    poses: [
      { ...FROM_ABOVE, j: [62, 62] },
      { ...FROM_ABOVE, j: [0, 0] },
    ],
    steps: ['From a Y, sweep to a T with thumbs up', 'Return to the Y'],
    slow: 'back',
  },

  // Vertical pull
  latp: {
    poses: [
      { h: [96, 112], t: 92, f: [126, 146], a: [107, 24] },
      { h: [96, 112], t: 102, f: [126, 146], a: [107, 62] },
    ],
    steps: ['Pull to your upper chest', 'Let your shoulders rise fully'],
    slow: 'back',
    props: [
      ['bench', 74, 120, 40],
      ['line', 112, 100, 134, 100],
      ['cable', 112, 0],
      ['grip', 'hand'],
    ],
  },
  pullup: hang([]),
  bpullup: hang([]),
  apull: hang([['knee-pad']]),
  slat: {
    poses: [
      { ...STAND, h: [94, 77], t: 72, j: [28, 28] },
      { ...STAND, h: [94, 77], t: 72, j: [-82, -82] },
    ],
    steps: ['Sweep the bar to your thighs', 'Rise with straight arms'],
    slow: 'back',
    props: [
      ['cable', 184, 4],
      ['grip', 'hand'],
    ],
  },
  dpo: {
    poses: [
      { ...LIE, j: [86, 86] },
      { ...LIE, j: [158, 166] },
    ],
    steps: ['Lower behind your head', 'Pull back over your chest'],
    slow: 'there',
    props: [BENCH, ['dumbbell', 'hand', 90]],
  },
  d2row: {
    poses: [
      { h: [80, 84], t: 36, f: [98, 146], a: [116, 104] },
      { h: [80, 84], t: 36, f: [98, 146], a: [98, 82] },
    ],
    steps: ['Row to your hips', 'Lower with a flat back'],
    slow: 'back',
    props: [['dumbbell', 'hand', 0]],
  },
  revsnow: {
    view: 'above',
    poses: [
      { ...FROM_ABOVE, j: [-70, -74] },
      { ...FROM_ABOVE, j: [72, 76] },
    ],
    steps: ['Sweep from your hips to overhead', 'Sweep back, arms off the floor'],
    slow: 'back',
  },

  // Hinge
  rdl: hinge(['barbell', 'hand', 0, 0]),
  drdl: hinge(['dumbbell', 'hand', 0]),
  dl: {
    poses: [
      { ...STAND, h: [77, 107], t: 32, a: [107, 130] },
      { ...STAND, s: [5, 46] },
    ],
    steps: ['Push the floor away and stand tall', 'Hips back, and lower with control'],
    slow: 'back',
    props: [['barbell', 'hand', 0, 0]],
  },
  hthr: {
    poses: [
      { h: [104.5, 135], t: 142, f: [138, 146], a: [106, 125], n: 120 },
      { h: [114, 108], t: 180, f: [138, 146], a: [112, 97], n: 145 },
    ],
    steps: ['Drive your hips up until level', 'Lower slowly'],
    slow: 'back',
    props: [
      ['box', 30, 114, 44, 36],
      ['barbell', 'hip', 1, -11],
    ],
  },
  dbridge: bridge([['dumbbell', 'hip', 0]]),
  gbr: bridge([]),
  slb: bridge(
    [],
    [
      [172, 124],
      [160, 84],
    ],
  ),

  // Lunge
  bss: {
    poses: [
      {
        h: [104, 82],
        t: 86,
        f: [
          [126, 146],
          [52, 108],
        ],
        s: HANG,
        toe: [0, 200],
      },
      {
        h: [98, 109],
        t: 76,
        f: [
          [126, 146],
          [52, 108],
        ],
        s: HANG,
        toe: [0, 200],
      },
    ],
    steps: ['Lower straight down', 'Push through your front heel'],
    slow: 'there',
    props: [
      ['bench', 24, 114, 40],
      ['dumbbell', 'hand', 0],
    ],
  },
  rlunge: lunge(HANG, [['dumbbell', 'hand', 0]]),
  blunge: lunge([8, 36], []),
  stepup: stepUp(HANG, [['dumbbell', 'hand', 0]]),
  bstep: stepUp([8, 36], []),
  sldl: {
    poses: [
      {
        h: [104, 76],
        t: 90,
        f: [
          [104, 146],
          [98, 146],
        ],
        a: [
          [107, 78],
          [146, 50],
        ],
      },
      {
        h: [90, 80],
        t: 12,
        f: [
          [104, 146],
          [24, 92],
        ],
        a: [
          [130, 114],
          [174, 58],
        ],
        toe: [0, -80],
      },
    ],
    steps: ['Hinge as your back leg rises', 'Pull your hips forward to stand'],
    slow: 'there',
    props: [
      ['wall', 178],
      ['dumbbell', 'near-hand', 0],
    ],
  },
  sidel: {
    poses: [
      {
        h: [112, 133],
        t: 176,
        f: [
          [182, 132],
          [182, 142],
        ],
        a: [34, 144],
        toe: [70, 70],
      },
      {
        h: [112, 133],
        t: 176,
        f: [
          [168, 90],
          [182, 142],
        ],
        a: [34, 144],
        toe: [100, 70],
      },
    ],
    steps: ['Lift from the side of your hip', 'Lower slowly'],
    slow: 'back',
  },

  // Hamstring curl
  lcurl: legCurl(false, [
    ['bench', 74, 112, 102],
    ['roller', 'foot'],
  ]),
  dlcurl: legCurl(true, [['dumbbell', 'foot', 90]]),
  slegc: {
    poses: [
      { ...SEATED, h: [84, 110], l: [0, -8], a: [98, 100] },
      { ...SEATED, h: [84, 110], l: [0, -112], a: [98, 100] },
    ],
    steps: ['Pull your heels under the seat', 'Take three seconds to return'],
    slow: 'back',
    props: [
      ['bench', 60, 118, 54],
      ['line', 74, 116, 70, 58],
      ['roller', 'foot'],
    ],
  },
  slcurl: {
    poses: [
      { h: [101.2, 122], t: 207, f: [138, 145], a: [107, 145], toe: 70 },
      { h: [105.6, 136], t: 188, f: [172, 145], a: [107, 145], toe: 70 },
    ],
    steps: ['Slide your heels out, hips up', 'Pull your heels back in'],
    slow: 'there',
    props: [['towel']],
  },

  // Side delts
  latr: {
    view: 'front',
    poses: [
      { ...FRONT, j: [-78, -86] },
      { ...FRONT, j: [2, -8] },
    ],
    steps: ['Raise to shoulder height', 'Lower slowly'],
    slow: 'back',
    props: [['dumbbell', 'hand', 0]],
  },
  clatr: {
    view: 'front',
    poses: [
      {
        ...FRONT,
        j: [
          [-96, -104],
          [-80, -88],
        ],
      },
      {
        ...FRONT,
        j: [
          [2, -8],
          [-80, -88],
        ],
      },
    ],
    steps: ['Raise to shoulder height', 'Lower slowly'],
    slow: 'back',
    props: [['cable', 44, 144]],
  },
  plank2: {
    poses: [
      PLANK_UP,
      {
        ...PLANK_UP,
        a: [
          [150, 110],
          [146, 146],
        ],
      },
    ],
    steps: ['Tap the opposite shoulder, hips still', 'Hand down, then switch sides'],
    slow: 'back',
  },

  // Rear delts
  fpull: {
    e: 1,
    poses: [
      { ...STAND, a: [146, 30] },
      { ...STAND, a: [112, 19] },
    ],
    steps: ['Pull to your forehead, elbows high', 'Return with control'],
    slow: 'back',
    props: [['cable', 206, 34]],
  },
  rfly: {
    view: 'front',
    poses: [
      { h: [120, 84], sho: [120, 62], f: [130, 146], head: [120, 58], j: [-84, -90] },
      { h: [120, 84], sho: [120, 62], f: [130, 146], head: [120, 58], j: [2, -8] },
    ],
    steps: ['Open your arms wide', 'Lower slowly'],
    slow: 'back',
    props: [['dumbbell', 'hand', 0]],
  },
  wallsl: {
    view: 'above',
    poses: [
      { ...FROM_ABOVE, j: [-52, -52] },
      { ...FROM_ABOVE, j: [0, 0] },
    ],
    steps: ['Lift out to a T, thumbs up', 'Lower with control'],
    slow: 'back',
  },

  // Biceps
  curl: curl([['dumbbell', 'hand', 0]]),
  ham: curl([['dumbbell', 'hand', 'arm']]),
  bcurl: curl([['barbell', 'hand', 0, 0]]),
  ccurl: curl([
    ['cable', 158, 146],
    ['grip', 'hand'],
  ]),
  tcurl: {
    poses: [
      {
        ...STAND,
        f: [
          [130, 122],
          [100, 146],
        ],
        j: [-86, -52],
      },
      {
        ...STAND,
        f: [
          [124, 92],
          [100, 146],
        ],
        j: [-86, 30],
      },
    ],
    steps: ['Curl against your own leg', 'Resist on the way down'],
    slow: 'back',
    props: [['strap']],
  },

  // Triceps
  pdown: {
    poses: [
      { ...STAND, t: 84, j: [-92, 38] },
      { ...STAND, t: 84, j: [-92, -84] },
    ],
    steps: ['Straighten fully', 'Return until your forearms are level'],
    slow: 'back',
    props: [
      ['cable', 138, 0],
      ['grip', 'hand'],
    ],
  },
  otri: {
    zoom: 0.86,
    poses: [
      { ...STAND, h: [104, 76], t: 78, j: [72, 208] },
      { ...STAND, h: [104, 76], t: 78, j: [72, 66] },
    ],
    steps: ['Straighten overhead', 'Lower until you feel a stretch'],
    slow: 'back',
    props: [['cable', 22, 132]],
  },
  dtri: {
    poses: [
      { ...LIE, j: [92, 90] },
      { ...LIE, j: [98, 196] },
    ],
    steps: ['Lower beside your ears', 'Straighten your arms'],
    slow: 'there',
    props: [BENCH, ['dumbbell', 'hand', 0]],
  },
  dkick: {
    poses: [
      { h: [84, 82], t: 28, f: [98, 146], j: [196, 280] },
      { h: [84, 82], t: 28, f: [98, 146], j: [196, 198] },
    ],
    steps: ['Straighten your arm behind you', 'Bend only at the elbow'],
    slow: 'back',
    props: [['dumbbell', 'hand', 'arm']],
  },
  kpu: {
    poses: [
      { h: [102.6, 125], t: 31.7, f: [48, 120], a: [142, 146], toe: 120 },
      { h: [107.6, 137], t: 8.6, f: [46, 122], a: [142, 146], toe: 120 },
    ],
    steps: ['Lower with elbows close', 'Push up from your knees'],
    slow: 'there',
  },
  bdip: {
    poses: [
      { h: [100, 108], t: 103, f: [164, 142], a: [84, 111], toe: 60 },
      { h: [103, 131], t: 101, f: [164, 142], a: [84, 111], toe: 60 },
    ],
    steps: ['Lower until your elbows reach 90 degrees', 'Press up'],
    slow: 'there',
    props: [['box', 40, 114, 50, 36]],
  },

  // Calves
  calf: calfRaise({ s: [9, 2] }, [['shoulder-pad']]),
  dcalf: calfRaise({ s: HANG }, [['dumbbell', 'hand', 0]]),
  bcalf: calfRaise(
    { s: [36, 22] },
    [['wall', 146]],
    [
      [84, 128],
      [88, 114],
    ],
  ),
  scalf: {
    poses: [
      { ...SEATED, h: [84, 112], f: [118, 141], a: [112, 104], toe: 12 },
      { ...SEATED, h: [84, 112], f: [120, 130], a: [112, 98], toe: -48 },
    ],
    steps: ['Lift your heels high, and pause', 'Lower to a full stretch'],
    slow: 'back',
    props: [
      ['bench', 60, 120, 40],
      ['box', 122, 141, 34, 9],
      ['disc', 'knee', 4, -12],
    ],
  },

  // Core
  cabc: {
    poses: [
      { h: [94, 112], t: 78, f: [58, 144], s: [14, -10], toe: 200 },
      { h: [94, 112], t: 22, f: [58, 144], s: [16, 2], toe: 200, n: -10 },
    ],
    steps: ['Curl your ribs to your hips', 'Rise slowly'],
    slow: 'back',
    props: [['cable', 162, 0]],
  },
  plank: {
    poses: [
      { h: [99, 132], t: 27, f: [28.5, 140], a: [160, 146], toe: -80 },
      { h: [97.3, 122.6], t: 14, f: [28.5, 140], a: [160, 146], toe: -80 },
    ],
    steps: ['Lift into one straight line and hold', 'Breathe, then lower'],
    slow: 'back',
    hold: true,
  },
  splank: {
    poses: [
      {
        h: [113, 140],
        t: 150,
        f: [184, 144],
        a: [
          [96, 146],
          [110, 124],
        ],
        toe: 60,
      },
      {
        h: [117, 128],
        t: 167,
        f: [184, 144],
        a: [
          [96, 146],
          [114, 118],
        ],
        toe: 60,
      },
    ],
    steps: ['Lift your hips into one line and hold', 'Lower, then switch sides'],
    slow: 'back',
    hold: true,
  },
  dbug: {
    poses: [
      { h: [120, 142], t: 180, f: [154, 106], a: [78, 96], toe: 70 },
      {
        h: [120, 142],
        t: 180,
        f: [
          [188, 132],
          [154, 106],
        ],
        a: [
          [78, 96],
          [34, 124],
        ],
        toe: 70,
      },
    ],
    steps: ['Reach the opposite arm and leg away', 'Bring them back, then switch'],
    slow: 'there',
  },
  bdog: {
    poses: [
      { h: [94, 107], t: 3, f: [60, 143], a: [140, 146], toe: 200 },
      {
        h: [94, 107],
        t: 3,
        f: [
          [25, 108],
          [60, 143],
        ],
        a: [
          [140, 146],
          [184, 98],
        ],
        toe: [-90, 200],
      },
    ],
    steps: ['Reach the opposite arm and leg out', 'Return, then switch sides'],
    slow: 'back',
  },
  hkr: {
    zoom: 0.8,
    poses: [
      { h: [118, 74], t: 90, f: [116, 144], a: [121, -16], toe: -40 },
      { h: [116, 74], t: 96, f: [148, 106], a: [121, -16], toe: -10 },
    ],
    steps: ['Lift your knees and tuck your hips', 'Lower without swinging'],
    slow: 'back',
    props: [['fixed-bar', 121, -16]],
  },
};
