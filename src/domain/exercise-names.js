/** Other names for exercises in the library, so people find them by the name they use in their gym. */

/** The same exercise under another name. */
export const SAME_AS = {
  bsq: ['back squat', 'barbell squat', 'high bar squat', 'low bar squat'],
  hack: ['hack squat'],
  sumo: ['sumo squat'],
  lext: ['quad extension'],
  bench: ['bench press', 'flat bench press', 'flat barbell press', 'bb bench press'],
  cpress: ['chest press'],
  dbp: ['db bench press', 'flat dumbbell press', 'dumbbell press', 'dumbbell chest press'],
  idbp: ['incline db press', 'incline dumbbell bench press'],
  pushup: ['push up'],
  fpush: ['decline push up', 'decline press up', 'feet raised push up'],
  ipush: ['incline push up'],
  ohp: ['overhead press', 'ohp', 'military press', 'barbell overhead press', 'strict press'],
  dohp: ['dumbbell shoulder press', 'db shoulder press', 'seated db press', 'seated dumbbell shoulder press'],
  pike: ['pike push up'],
  cgpu: ['diamond push up', 'diamond press up', 'close grip push up'],
  crow: ['cable row', 'seated row'],
  drow: ['single arm dumbbell row', 'dumbbell row', 'one arm row'],
  irow: ['australian pull up', 'bodyweight row'],
  bbrow: ['bent over row', 'barbell row', 'bb row'],
  latp: ['pulldown', 'lat pull down', 'cable pulldown'],
  apull: ['assisted pull up'],
  rdl: ['rdl', 'barbell romanian deadlift', 'barbell rdl'],
  drdl: ['dumbbell rdl', 'db rdl'],
  dl: ['conventional deadlift', 'barbell deadlift'],
  hthr: ['hip thrust'],
  bss: ['split squat', 'rear foot elevated split squat'],
  latr: ['lateral raise', 'side raise', 'dumbbell lateral raise', 'db lateral raise', 'side lateral raise'],
  clatr: ['cable lateral raise'],
  rfly: ['rear delt fly', 'reverse fly', 'dumbbell reverse fly', 'bent over reverse fly'],
  lcurl: ['leg curl', 'hamstring curl'],
  curl: ['bicep curl', 'biceps curl', 'db curl'],
  pdown: ['pushdown', 'tricep pushdown', 'triceps pushdown', 'rope pushdown', 'tricep rope pushdown'],
  otri: ['cable overhead tricep extension', 'overhead tricep extension'],
  dkick: ['tricep kickback', 'triceps kickback'],
  bdip: ['tricep dip on a bench'],
  calf: ['calf raise'],
  cabc: ['kneeling cable crunch'],
};

/** Close enough to show in a search, though not the same. */
const FIND_WITH = {
  legp: 'machine quads',
  pullup: 'chin up chinup',
  dtri: 'skull crusher skullcrusher',
  revsnow: 'superman',
  dbridge: 'hip thrust',
  hkr: 'leg raise abs',
  plank: 'abs',
  cabc: 'abs',
  dbug: 'abs',
  fpull: 'rear delt',
  blunge: 'lunges',
  rlunge: 'lunges',
};

/** Everything a search may find an exercise by. "Pull-up", "pull up" and "pullup" are one. */
export function getSearchText({ id, name, muscles, pattern }) {
  const text = [
    name,
    ...(SAME_AS[id] ?? []),
    FIND_WITH[id],
    ...muscles,
    pattern === 'yoga' ? 'yoga stretch' : '',
  ]
    .join(' ')
    .toLowerCase()
    .replaceAll('-', ' ');
  return `${text} ${text.replaceAll(' up', 'up')}`;
}

export function matchesSearch(exercise, search) {
  const text = getSearchText(exercise);
  return search
    .toLowerCase()
    .split(/[\s-]+/)
    .filter(Boolean)
    .every((word) => text.includes(word) || (word.length > 3 && text.includes(word.replace(/s$/, ''))));
}
