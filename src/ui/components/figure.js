/** Draws the person in an exercise demo: joints are worked out from a pose, then drawn as limbs. */
import { html } from '../html.js';

const TORSO = 44;
const NECK = 14;
const ARM = [24, 23];
const LEG = [36, 35];
const FOOT = 11;
const FLOOR = 150;
/** Half the width of the shoulders and hips, seen from the front. */
const FRONT_WIDTH = { shoulder: 13, hip: 7 };

const toRadians = (degrees) => (degrees * Math.PI) / 180;
const add = ([x, y], [dx, dy]) => [x + dx, y + dy];
const polar = (length, degrees) => [
  length * Math.cos(toRadians(degrees)),
  -length * Math.sin(toRadians(degrees)),
];
const mix = (a, b, share) => a + (b - a) * share;
const mixAll = (a, b, share) => a.map((value, i) => mix(value, b[i], share));

/** Finds the middle joint of an arm or leg that has to reach a point. */
function reach(start, target, [upper, lower], bend) {
  const [dx, dy] = [target[0] - start[0], target[1] - start[1]];
  const distance = Math.hypot(dx, dy) || 0.01;
  const length = Math.min(Math.max(distance, Math.abs(upper - lower) + 0.5), upper + lower - 0.01);
  const [ux, uy] = [dx / distance, dy / distance];
  const along = (length ** 2 + upper ** 2 - lower ** 2) / (2 * length);
  const aside = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * bend;
  return {
    middle: [start[0] + ux * along + uy * aside, start[1] + uy * along - ux * aside],
    end: [start[0] + ux * length, start[1] + uy * length],
  };
}

function swing(start, [first, second], [upper, lower]) {
  const middle = add(start, polar(upper, first));
  return { middle, end: add(middle, polar(lower, second)) };
}

/** One value for both sides, or a pair of near and far. */
const pairOf = (value) => (Array.isArray(value?.[0]) ? value : [value, value]);
const toePair = (value = 0) => (Array.isArray(value) ? value : [value, value]);

/** Where everything is, `share` of the way from the first pose to the second. */
export function getSkeleton(movement, share) {
  const [from, to] = movement.poses;
  const isFlat = Boolean(movement.view);
  const hip = mixAll(from.h, to.h, share);
  const shoulder = isFlat
    ? mixAll(from.sho, to.sho, share)
    : add(hip, polar(TORSO, mix(from.t, to.t, share)));
  const headAngle = isFlat ? 90 : mix(from.n ?? from.t, to.n ?? to.t, share);
  const head = from.head ? mixAll(from.head, to.head, share) : add(shoulder, polar(NECK, headAngle));

  const sides = [0, 1].map((side) => {
    const flip = isFlat && side === 1 ? -1 : 1;
    const mirror = ([x, y]) => (flip === 1 ? [x, y] : [2 * hip[0] - x, y]);
    const mirrorAngle = (angle) => (flip === 1 ? angle : 180 - angle);
    const armRoot = isFlat ? add(shoulder, [flip * FRONT_WIDTH.shoulder, 2]) : shoulder;
    const legRoot = isFlat ? add(hip, [flip * FRONT_WIDTH.hip, 0]) : hip;
    const between = (key) => mixAll(pairOf(from[key])[side], pairOf(to[key])[side], share);

    let arm;
    if (from.j) arm = swing(armRoot, between('j').map(mirrorAngle), ARM);
    else {
      const elbow = (movement.e ?? -1) * (isFlat ? -flip : 1);
      const target =
        from.s && to.s ? add(shoulder, between('s')) : mirror(mixAll(...handEnds(from, to, side), share));
      arm = reach(armRoot, target, ARM, elbow);
    }
    const leg = from.l
      ? swing(legRoot, between('l'), LEG)
      : reach(legRoot, mirror(between('f')), LEG, isFlat ? flip : 1);
    const toe = mix(toePair(from.toe)[side], toePair(to.toe)[side], share);
    const footAngle = isFlat ? mirrorAngle(from.toe ?? -35) : from.l ? between('l')[1] + 80 : toe;
    return {
      arm: { root: armRoot, ...arm },
      leg: { root: legRoot, ...leg, toe: add(leg.end, polar(FOOT, footAngle)) },
    };
  });
  return { hip, shoulder, head, near: sides[0], far: sides[1] };
}

/** Hands may be measured from the shoulder in one pose and from the stage in the other. */
function handEnds(from, to, side) {
  return [from, to].map((pose) => {
    if (pose.a) return pairOf(pose.a)[side];
    return add(add(pose.h, polar(TORSO, pose.t)), pairOf(pose.s)[side]);
  });
}

const path = (...points) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;

/** A strip along the front or back of a limb, for the muscle that is working. */
function strip(from, to, side, [start, end], width) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  const offset = [((-dy * side) / length) * width, ((dx * side) / length) * width];
  return path(add(mixAll(from, to, start), offset), add(mixAll(from, to, end), offset));
}

/** Front of the body is 1 on the torso and -1 on limbs, because they are drawn downwards. */
function musclePath(muscle, { hip, shoulder, near, far }, isFlat) {
  const both = (draw) => (isFlat ? draw(near, 1) + draw(far, -1) : draw(near, 1));
  switch (muscle) {
    case 'Chest':
      return strip(hip, shoulder, 1, [0.62, 0.92], 4);
    case 'Core':
      return strip(hip, shoulder, isFlat ? 0 : 1, [0.12, 0.6], 3.5);
    case 'Back':
      return strip(hip, shoulder, isFlat ? 0 : -1, [0.35, 0.92], 4);
    case 'Shoulders':
      return both(({ arm }) => path(arm.root, mixAll(arm.root, arm.middle, 0.3)));
    case 'Biceps':
      return both(({ arm }) => strip(arm.root, arm.middle, -1, [0.35, 0.85], 2));
    case 'Triceps':
      return both(({ arm }) => strip(arm.root, arm.middle, 1, [0.3, 0.85], 2));
    case 'Quads':
      return both(({ leg }, flip) => strip(leg.root, leg.middle, -flip, [0.25, 0.9], 3));
    case 'Hamstrings':
      return both(({ leg }) => strip(leg.root, leg.middle, 1, [0.25, 0.9], 3));
    case 'Glutes':
      return both(({ leg }, flip) => strip(leg.root, leg.middle, flip, [-0.06, 0.16], isFlat ? 2 : 5));
    default:
      return both(({ leg }) => strip(leg.middle, leg.end, isFlat ? 0 : 1, [0.1, 0.6], 2.5));
  }
}

const circle = ([x, y], radius, name) =>
  html`<circle class="${name}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" />`;
const line = (points, name) => html`<path class="${name}" d="${path(...points)}" />`;
const box = ([x, y, width, height], name) =>
  html`<rect class="${name}" x="${x}" y="${y}" width="${width}" height="${height}" rx="3" />`;

function dumbbell([x, y], angle) {
  return html`
    <g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(-angle).toFixed(1)})">
      <path class="kit__bar" d="M-8 0H8" />
      <rect class="kit__weight" x="-13" y="-5.5" width="7" height="11" rx="2" />
      <rect class="kit__weight" x="6" y="-5.5" width="7" height="11" rx="2" />
    </g>
  `;
}

const angleBetween = (a, b) => (Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI;

/** Equipment that stands still, drawn behind the person. */
const STATIC_KIT = {
  bench: (_, x, y, width) => html`
    ${box([x, y, width, 6], 'kit__pad')}
    ${line(
      [
        [x + 9, y + 6],
        [x + 9, FLOOR],
      ],
      'kit__frame',
    )}
    ${line(
      [
        [x + width - 9, y + 6],
        [x + width - 9, FLOOR],
      ],
      'kit__frame',
    )}
  `,
  box: (_, ...size) => box(size, 'kit__box'),
  line: (_, x1, y1, x2, y2) =>
    line(
      [
        [x1, y1],
        [x2, y2],
      ],
      'kit__pad-line',
    ),
  wall: (_, x) =>
    line(
      [
        [x, 10],
        [x, FLOOR],
      ],
      'kit__pad-line',
    ),
};

/** Equipment that follows the person. */
const MOVING_KIT = {
  barbell: ({ points }, at, dx, dy) =>
    html`${circle(add(points[at], [dx, dy]), 15, 'kit__plate')}${circle(add(points[at], [dx, dy]), 3, 'kit__hub')}`,
  dumbbell({ points, skeleton, isFlat }, at, angle) {
    const { near, far } = skeleton;
    if (at === 'middle') return dumbbell([skeleton.hip[0], near.arm.end[1] + 6], angle);
    const spin = angle === 'arm' ? angleBetween(near.arm.middle, near.arm.end) + 90 : angle;
    const other = isFlat && at === 'hand' ? dumbbell(far.arm.end, spin) : null;
    return html`${dumbbell(at === 'hip' ? add(points.hip, [0, -10]) : points[at], spin)}${other}`;
  },
  disc: ({ points }, at, dx, dy) => circle(add(points[at], [dx, dy]), 9, 'kit__plate'),
  roller: ({ points }) => circle(add(points.foot, [0, -5]), 5, 'kit__box'),
  platform: ({ points }, at, angle) =>
    line(
      [add(points[at], polar(-14, angle)), add(points[at], polar(22, angle))].map((p) =>
        add(p, polar(5, angle - 90)),
      ),
      'kit__pad-line',
    ),
  cable: ({ points }, x, y) =>
    html`${line([[x, y], points.hand], 'kit__cable')}${circle([x, y], 4, 'kit__hub')}`,
  grip: ({ points }) => line([add(points.hand, [-5, 0]), add(points.hand, [5, 0])], 'kit__bar'),
  handle: ({ points }, _at, x, y) =>
    html`${line([points.hand, [x, y]], 'kit__frame')}${line([add(points.hand, [0, -6]), add(points.hand, [0, 6])], 'kit__bar')}`,
  'fixed-bar': (_, x, y) => html`${circle([x, y], 4, 'kit__hub')}`,
  'back-pad'({ skeleton: { hip, shoulder } }) {
    return html`<path class="kit__pad-line" d="${strip(hip, shoulder, -1, [-0.05, 1.1], 10)}" />`;
  },
  'shoulder-pad': ({ points }) =>
    line([add(points.sho, [-7, -7]), add(points.sho, [9, -7])], 'kit__pad-line'),
  'knee-pad': ({ skeleton: { near } }) =>
    line([add(near.leg.middle, [-26, 8]), add(near.leg.middle, [10, 8])], 'kit__pad-line'),
  towel: ({ points }) => line([add(points.foot, [-10, 5]), add(points.foot, [10, 5])], 'kit__cable'),
  strap: ({ points }) => line([points.hand, points.foot], 'kit__cable'),
};
/** Drawn before the person, so hands and feet show on top. */
const BEHIND = new Set(['back-pad', 'cable', 'handle', 'platform', 'knee-pad', 'strap']);

const limb = ({ root, middle, end, toe }, name) =>
  html`<path class="${name}" d="${path(root, middle, end, ...(toe ? [toe] : []))}" />`;

/** The whole picture at one moment. `muscles` lists the main one first. */
export function drawFigure(movement, muscles, share) {
  const skeleton = getSkeleton(movement, share);
  const { hip, shoulder, head, near, far } = skeleton;
  const isFlat = Boolean(movement.view);
  const points = {
    hip,
    sho: shoulder,
    hand: near.arm.end,
    'near-hand': near.arm.end,
    foot: near.leg.end,
    knee: near.leg.middle,
  };
  const context = { points, skeleton, isFlat };
  const kit = (table, isWanted) =>
    (movement.props ?? [])
      .filter(([name]) => table[name] && isWanted(name))
      .map(([name, ...options]) => table[name](context, ...options));
  const farStyle = isFlat ? 'body' : 'body body--far';
  const zoom = movement.zoom ?? 1;
  return html`
    <g transform="translate(${120 * (1 - zoom)} ${FLOOR * (1 - zoom)}) scale(${zoom})">
      ${movement.view !== 'above' && html`<path class="stage__floor" d="M-30 ${FLOOR}H270" />`}
      ${kit(STATIC_KIT, () => true)} ${limb(far.leg, farStyle)} ${limb(far.arm, `${farStyle} body--arm`)}
      ${kit(MOVING_KIT, (name) => BEHIND.has(name))}
      ${
        isFlat
          ? html`<path
              class="body body--trunk"
              d="${path(near.arm.root, far.arm.root, far.leg.root, near.leg.root)}Z"
            />`
          : html`<path class="body body--torso" d="${path(hip, shoulder)}" />`
      }
      <path class="body body--arm" d="${path(shoulder, head)}" />
      ${limb(near.leg, 'body')} ${circle(head, 8.5, 'body__head')}
      ${muscles
        .slice(0, 3)
        .map((muscle, i) => {
          const name = i ? 'muscle muscle--second' : 'muscle';
          return {
            muscle,
            markup: html`<path class="${name}" d="${musclePath(muscle, skeleton, isFlat)}" />`,
          };
        })
        .filter(({ muscle }) => !['Biceps', 'Triceps', 'Shoulders'].includes(muscle))
        .map(({ markup }) => markup)}
      ${limb(near.arm, 'body body--arm body--near-arm')}
      ${muscles
        .slice(0, 3)
        .map((muscle, i) => ({ muscle, name: i ? 'muscle muscle--second' : 'muscle' }))
        .filter(({ muscle }) => ['Biceps', 'Triceps', 'Shoulders'].includes(muscle))
        .map(
          ({ muscle, name }) =>
            html`<path class="${name} muscle--arm" d="${musclePath(muscle, skeleton, isFlat)}" />`,
        )}
      ${kit(MOVING_KIT, (name) => !BEHIND.has(name))}
    </g>
  `;
}
