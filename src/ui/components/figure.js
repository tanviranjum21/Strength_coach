/** Draws the person in an exercise demo: joints are worked out from a pose, then drawn as limbs. */
import { html } from '../html.js';
import { drawFixedKit, drawKitBehind, drawKitInFront } from './equipment.js';
import { FLOOR, add, mix, mixAll, path, polar, strip } from './figure-geometry.js';

const TORSO = 44;
const NECK = 14;
const ARM = [24, 23];
const LEG = [36, 35];
const FOOT = 11;
/** Half the width of the shoulders and hips, seen from the front. */
const FRONT_WIDTH = { shoulder: 13, hip: 7 };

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
    const footAngle = isFlat
      ? mirrorAngle(from.toe ?? -35)
      : from.l
        ? (between('l')[2] ?? between('l')[1] + 80)
        : toe;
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
const limb = ({ root, middle, end, toe }, name) =>
  html`<path class="${name}" d="${path(root, middle, end, ...(toe ? [toe] : []))}" />`;

const shortestCables = new WeakMap();

/** How far a cable has been pulled out, or 0 without one. */
function getPull(movement, hand) {
  const cable = movement.props?.find(([name]) => name === 'cable');
  if (!cable) return 0;
  const measure = ([x, y]) => Math.hypot(x - cable[1], y - cable[2]);
  if (!shortestCables.has(movement)) {
    const ends = [0, 1].map((share) => measure(getSkeleton(movement, share).near.arm.end));
    shortestCables.set(movement, Math.min(...ends));
  }
  return Math.max(0, measure(hand) - shortestCables.get(movement));
}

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
  const context = { points, skeleton, isFlat, pull: getPull(movement, points.hand) };
  const farStyle = isFlat ? 'body' : 'body body--far';
  const zoom = movement.zoom ?? 1;
  return html`
    <g transform="translate(${120 * (1 - zoom)} ${FLOOR * (1 - zoom)}) scale(${zoom})">
      ${movement.view !== 'above' && !movement.hasNoFloor && html`<path class="stage__floor" d="M-30 ${FLOOR}H270" />`}
      ${drawFixedKit(movement, context)} ${limb(far.leg, farStyle)} ${limb(far.arm, `${farStyle} body--arm`)}
      ${drawKitBehind(movement, context)}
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
      ${drawKitInFront(movement, context)}
    </g>
  `;
}
