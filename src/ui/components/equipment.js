/**
 * The equipment in an exercise demo, seen from the side. `content/movements.js` names the pieces and says
 * where they go. Fixed pieces stand still behind the person, and moving pieces follow a joint.
 */
import { html } from '../html.js';
import { FLOOR, add, path, polar, strip } from './figure-geometry.js';

const circle = ([x, y], radius, name) =>
  html`<circle class="${name}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" />`;
const line = (points, name) => html`<path class="${name}" d="${path(...points)}" />`;
const box = (x, y, width, height, name, radius = 1.5) =>
  html`<rect
    class="${name}"
    x="${x.toFixed(1)}"
    y="${y.toFixed(1)}"
    width="${width}"
    height="${height}"
    rx="${radius}"
  />`;

/** Square steel tube, with light catching one side. */
const tube = (points) => html`${line(points, 'kit__tube')}${line(points, 'kit__tube-light')}`;
/** A padded cushion along a line. */
const cushion = (points) => html`${line(points, 'kit__cushion')}${line(points, 'kit__cushion-light')}`;
const foot = (x) => box(x - 7, FLOOR - 3, 14, 3, 'kit__rubber');
const post = (x, top) => html`
  ${tube([
    [x, top],
    [x, FLOOR - 3],
  ])}
  ${foot(x)}
`;

/** A bumper plate: rubber, a coloured face, and the steel sleeve in the middle. */
function plate(at, radius = 16) {
  const holes = [45, 135, 225, 315].map((angle) =>
    circle(add(at, polar(radius * 0.56, angle)), radius * 0.09, 'kit__hole'),
  );
  return html`
    ${circle(at, radius, 'kit__rubber kit__rim')} ${circle(at, radius * 0.82, 'kit__plate')}
    ${circle(at, radius * 0.7, 'kit__ring')} ${holes} ${circle(at, radius * 0.3, 'kit__steel')}
    ${circle(at, radius * 0.13, 'kit__hole')}
  `;
}

const HEX_HEAD = 'M-3.5 -6.5H3.5L5 -3.5V3.5L3.5 6.5H-3.5L-5 3.5V-3.5Z';

function dumbbell([x, y], angle) {
  const head = (offset) => html`
    <g transform="translate(${offset} 0)">
      <path class="kit__weight" d="${HEX_HEAD}" />
      <path class="kit__weight-light" d="M-3 -4H3" />
    </g>
  `;
  return html`
    <g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(-angle).toFixed(1)})">
      <path class="kit__handle" d="M-8 0H8" />
      ${head(-10.5)} ${head(10.5)}
    </g>
  `;
}

const angleBetween = (a, b) => (Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI;

const STACK = { plates: 9, height: 5, top: 98, most: 30 };

/** The tower a cable comes from. Its weights rise as the cable is pulled. */
function cableTower([x, y], pull) {
  const isLeft = x < 60;
  const left = isLeft ? 2 : Math.max(x + 8, 200);
  const width = 24;
  const near = isLeft ? left + width : left;
  const beam = Math.max(y, 4);
  const lifted = 4;
  const rise = Math.min(STACK.most, pull * 0.7);
  return html`
    ${post(left, -20)} ${post(left + width, -20)}
    ${tube([
      [near, beam],
      [x, beam],
    ])}
    ${line(
      [
        [left + width / 2, -20],
        [left + width / 2, STACK.top - rise],
      ],
      'kit__cable',
    )}
    ${Array.from({ length: STACK.plates }, (_, i) =>
      box(
        left + 3.5,
        STACK.top + i * STACK.height - (i < lifted ? rise : 0),
        width - 7,
        STACK.height - 0.8,
        i < lifted ? 'kit__plate' : 'kit__rubber',
        0.8,
      ),
    )}
  `;
}

/** Drawn behind the person, and never moves. */
const FIXED = {
  bench: (_, x, y, width) => html`
    ${tube([
      [x + 7, y + 6],
      [x + 7, FLOOR - 3],
    ])}
    ${tube([
      [x + width - 7, y + 6],
      [x + width - 7, FLOOR - 3],
    ])}
    ${
      FLOOR - y > 24 &&
      tube([
        [x + 7, FLOOR - 9],
        [x + width - 7, FLOOR - 9],
      ])
    }
    ${foot(x + 7)} ${foot(x + width - 7)} ${box(x, y, width, 8, 'kit__pad', 3)}
    ${box(x + 3, y + 1.4, width - 6, 1.6, 'kit__shine', 0.8)}
  `,
  /** A wooden box to step on, or a low step when it is flat. */
  box(_, x, y, width, height) {
    if (height < 20) {
      return html`
        ${box(x, y, width, height, 'kit__rubber', 2)} ${box(x + 2, y, width - 4, 2.4, 'kit__plate', 1)}
      `;
    }
    return html`
      ${box(x, y, width, height, 'kit__wood', 2)} ${box(x, y, width, 4, 'kit__wood-edge', 1.5)}
      ${box(x + width / 2 - 7, y + height * 0.42, 14, 4.5, 'kit__hole', 2.25)}
      ${[
        [x + 4, y + 8],
        [x + width - 4, y + 8],
        [x + 4, y + height - 4],
        [x + width - 4, y + height - 4],
      ].map((at) => circle(at, 0.9, 'kit__hole'))}
    `;
  },
  line: (_, x1, y1, x2, y2) =>
    cushion([
      [x1, y1],
      [x2, y2],
    ]),
  wall: (_, x) => html`
    ${box(x, -30, 100, FLOOR + 30, 'kit__wall', 0)}
    ${line(
      [
        [x, -30],
        [x, FLOOR],
      ],
      'kit__wall-edge',
    )}
  `,
  /** An upright with a hook that holds the bar between sets. */
  rack: (_, x, y) => html`
    ${post(x, y - 18)}
    ${line(
      [
        [x, y + 4],
        [x - 7, y + 4],
        [x - 7, y - 1],
      ],
      'kit__hook',
    )}
  `,
  /** The rail that a leg press slides along. */
  rail: (_, x1, y1, x2, y2) => html`
    ${post(x2 - 8, y2 + 6)}
    ${tube([
      [x1, y1],
      [x2, y2],
    ])}
  `,
};

/** Follows the person, and is drawn behind them so that hands and feet show on top. */
const BEHIND = {
  cable({ points, pull }, x, y) {
    return html`
      ${cableTower([x, y], pull)} ${line([[x, y], points.hand], 'kit__cable')}
      ${circle([x, y], 5, 'kit__rubber')} ${circle([x, y], 2, 'kit__steel')}
    `;
  },
  /** The lever of a pressing machine. */
  handle: ({ points: { hand } }, _at, x, y) => html`
    ${post(x + 14, y - 6)}
    ${tube([
      [x + 14, y],
      [x, y],
    ])}
    ${tube([[x, y], hand])} ${circle([x, y], 4.5, 'kit__rubber')} ${circle([x, y], 1.8, 'kit__steel')}
    ${line([add(hand, [0, -7]), add(hand, [0, 7])], 'kit__grip')}
  `,
  /** What the feet push against. A leg press carries its plates on the far side. */
  platform({ points }, at, angle) {
    const surface = [-14, 22].map((along) => add(add(points[at], polar(along, angle)), polar(5, angle - 90)));
    const isSled = angle > 90;
    const middle = add(add(points[at], polar(4, angle)), polar(20, angle - 90));
    return html`
      ${isSled && html`${tube([add(points[at], polar(6, angle - 90)), middle])}${plate(middle, 13)}`}
      ${line(surface, 'kit__platform')}
    `;
  },
  'back-pad': ({ skeleton: { hip, shoulder } }) =>
    html`${['kit__cushion', 'kit__cushion-light'].map(
      (name) => html`<path class="${name}" d="${strip(hip, shoulder, -1, [-0.05, 1.1], 11)}" />`,
    )}`,
  'knee-pad': ({ skeleton: { near } }) =>
    cushion([add(near.leg.middle, [-26, 9]), add(near.leg.middle, [10, 9])]),
  strap: ({ points }) => line([points.hand, points.foot], 'kit__strap'),
  /** The arm that joins the roller of a leg machine to its hinge at the knee. */
  roller: ({ points }) => html`
    ${tube([points.knee, points.foot])} ${circle(points.knee, 5, 'kit__rubber')}
    ${circle(points.knee, 2, 'kit__steel')}
  `,
};

/** Follows the person, in front of them. */
const FRONT = {
  barbell: ({ points }, at, dx, dy) => plate(add(points[at], [dx, dy])),
  disc: ({ points }, at, dx, dy) => plate(add(points[at], [dx, dy]), 10),
  dumbbell({ points, skeleton, isFlat }, at, angle) {
    const { near, far } = skeleton;
    if (at === 'middle') return dumbbell([skeleton.hip[0], near.arm.end[1] + 6], angle);
    const spin = angle === 'arm' ? angleBetween(near.arm.middle, near.arm.end) + 90 : angle;
    const other = isFlat && at === 'hand' ? dumbbell(far.arm.end, spin) : null;
    return html`${dumbbell(at === 'hip' ? add(points.hip, [0, -10]) : points[at], spin)}${other}`;
  },
  roller: ({ points }) => html`
    ${circle(add(points.foot, [0, -6]), 6.5, 'kit__pad')}
    ${circle(add(points.foot, [0, -6]), 2.2, 'kit__steel')}
  `,
  grip: ({ points }) => line([add(points.hand, [-6, 0]), add(points.hand, [6, 0])], 'kit__grip'),
  /** The bar of a pull-up rig, end on. */
  'fixed-bar'(_, x, y) {
    return html`${circle([x, y], 4, 'kit__rubber')}${circle([x, y], 2.4, 'kit__steel')}`;
  },
  'shoulder-pad': ({ points }) => cushion([add(points.sho, [-9, -5]), add(points.sho, [9, -5])]),
  towel: ({ points }) => line([add(points.foot, [-10, 5]), add(points.foot, [10, 5])], 'kit__strap'),
};

/** A high bar hangs from an arm. A low one sits straight on its posts. */
const FRAMES = {
  'fixed-bar'(_, x, y) {
    if (y > 40) return post(x, y);
    const back = x + 62;
    return html`
      ${post(back, y - 4)}
      ${tube([
        [x, y],
        [back, y],
      ])}
      ${tube([
        [back - 22, y],
        [back, y + 22],
      ])}
    `;
  },
  'shoulder-pad': ({ points }) => html`
    ${post(154, points.sho[1] - 30)}
    ${tube([
      [154, points.sho[1] - 6],
      [points.sho[0], points.sho[1] - 6],
    ])}
  `,
};

const draw = (table) => (movement, context) =>
  (movement.props ?? [])
    .filter(([name]) => table[name])
    .map(([name, ...options]) => table[name](context, ...options));

export const drawFixedKit = draw({ ...FIXED, ...FRAMES });
export const drawKitBehind = draw(BEHIND);
export const drawKitInFront = draw(FRONT);
