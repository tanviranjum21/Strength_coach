/**
 * Yoga poses and what each one asks of the body. The `id` values are stored in people's logs, so never
 * rename them. The words are in content/poses.js. The reasons for the tags are in docs/health-rules.md.
 *
 * @typedef {'headDown'|'legsUp'|'onBack'|'onFront'|'kneel'|'deepKnee'|'wrists'|'shoulder'|'bend'|'arch'|'balance'|'effort'} Tag
 * @typedef {{ hold: number, most?: number, tags: Tag[], sides?: 2 }} Pose Seconds held, and the longest hold.
 */

/** @type {Record<string, Pose>} */
export const POSES = {
  seat: { hold: 40, most: 90, tags: [] },
  mountain: { hold: 30, most: 45, tags: [] },
  sidebend: { hold: 25, most: 40, tags: [], sides: 2 },
  chest: { hold: 30, most: 45, tags: ['shoulder'] },
  halflift: { hold: 30, most: 45, tags: [] },
  fold: { hold: 30, most: 45, tags: ['headDown', 'bend'] },
  downdog: { hold: 30, most: 45, tags: ['headDown', 'wrists', 'shoulder'] },
  chair: { hold: 20, most: 30, tags: ['deepKnee', 'effort', 'shoulder'] },
  warrior: { hold: 25, most: 45, tags: ['effort'], sides: 2 },
  tree: { hold: 25, most: 45, tags: ['balance'], sides: 2 },
  squat: { hold: 30, most: 60, tags: ['deepKnee'] },
  catcow: { hold: 45, most: 75, tags: ['kneel', 'wrists'] },
  birddog: { hold: 20, most: 30, tags: ['kneel', 'wrists'], sides: 2 },
  child: { hold: 40, most: 90, tags: ['kneel', 'deepKnee'] },
  lunge: { hold: 30, most: 50, tags: ['kneel', 'shoulder'], sides: 2 },
  runner: { hold: 30, most: 50, tags: ['kneel', 'bend'], sides: 2 },
  sphinx: { hold: 35, most: 60, tags: ['onFront', 'arch'] },
  locust: { hold: 15, most: 25, tags: ['onFront', 'arch', 'effort'] },
  bridge: { hold: 25, most: 40, tags: ['onBack', 'effort'] },
  knees: { hold: 40, most: 75, tags: ['onBack'] },
  hamstring: { hold: 35, most: 60, tags: ['onBack'], sides: 2 },
  wall: { hold: 60, most: 150, tags: ['onBack', 'legsUp'] },
  seatfold: { hold: 40, most: 75, tags: ['bend'] },
  butterfly: { hold: 40, most: 90, tags: [] },
  rest: { hold: 60, most: 150, tags: ['onBack'] },
};
