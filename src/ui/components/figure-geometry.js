/** Points, angles and lines shared by the person and the equipment. Angles are in degrees: 90 is up. */
export const FLOOR = 150;

const toRadians = (degrees) => (degrees * Math.PI) / 180;
export const add = ([x, y], [dx, dy]) => [x + dx, y + dy];
export const polar = (length, degrees) => [
  length * Math.cos(toRadians(degrees)),
  -length * Math.sin(toRadians(degrees)),
];
export const mix = (a, b, share) => a + (b - a) * share;
export const mixAll = (a, b, share) => a.map((value, i) => mix(value, b[i], share));

export const path = (...points) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;

/** A strip along the front or back of a limb, for the muscle that is working. */
export function strip(from, to, side, [start, end], width) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  const offset = [((-dy * side) / length) * width, ((dx * side) / length) * width];
  return path(add(mixAll(from, to, start), offset), add(mixAll(from, to, end), offset));
}
