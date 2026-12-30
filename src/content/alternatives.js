/** What an exercise needs, so the app can ask before it suggests one. Nothing here means only the floor. */
import { EXERCISE_BY_ID } from '../domain/exercises.js';

const CABLE = 'a cable machine';
const BARBELL = 'a barbell and rack';
const NEEDS = {
  bsq: BARBELL,
  legp: 'the leg press',
  hack: 'the hack squat machine',
  lext: 'the leg extension machine',
  bench: 'a bench with a barbell',
  cpress: 'the chest press machine',
  ohp: BARBELL,
  mohp: 'the shoulder press machine',
  crow: CABLE,
  csrow: 'the chest-supported row machine',
  bbrow: BARBELL,
  latp: 'the lat pulldown machine',
  pullup: 'a pull-up bar',
  bpullup: 'a pull-up bar',
  apull: 'the assisted pull-up machine',
  slat: CABLE,
  rdl: BARBELL,
  hthr: BARBELL,
  dl: BARBELL,
  lcurl: 'the leg curl machine',
  slegc: 'the seated leg curl machine',
  clatr: CABLE,
  fpull: CABLE,
  bcurl: BARBELL,
  ccurl: CABLE,
  pdown: CABLE,
  otri: CABLE,
  calf: 'the calf raise machine',
  scalf: 'the seated calf raise machine',
  cabc: CABLE,
  hkr: 'a pull-up bar',
  irow: 'a low fixed bar',
  boxsq: 'a sturdy chair or bench',
  ipush: 'a sturdy bench',
  bstep: 'a sturdy step',
  bdip: 'a sturdy bench',
};

/** Two exercises that need the same thing have the same words, so one answer counts for both. */
export function getNeed(id) {
  const { equipment, made, barbell } = EXERCISE_BY_ID[id];
  if (equipment === 'd') return 'dumbbells';
  if (made && equipment === 'g') return barbell ? BARBELL : 'its machine or cable';
  return NEEDS[id] ?? null;
}

/** After the NHS page on sprains and strains. See docs/health-rules.md. */
export const PAIN_ADVICE =
  'Stop this one. Muscles may burn and tire, but a joint should not hurt. Call 111 if pain, swelling or bruising gets worse. Call 999 or go to A&E if you heard a crack, a limb is numb, tingling or an odd shape, or you have chest pain, faint or struggle to breathe.';
