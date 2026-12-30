/**
 * An exercise somebody adds themselves, and the check that it is one.
 *
 * A name has to hold a word for a movement ("press", "curl", "warrior"). The words around it are ones a gym uses. One
 * or two that are new here are fine with a line on how it is done, because gyms have names for everything. Things that
 * are not exercise, links and rude words are refused. It runs on the device and sends nothing anywhere.
 */
import { SAME_AS } from './exercise-names.js';
import { EXERCISES, MUSCLES } from './exercises.js';
import { LIMITS } from './own-plan.js';

export const NAME_LENGTH = { least: 3, most: 40 };
export const CUE_LENGTH = 200;
export const MOST_HELPERS = 2;
export const MOST_MADE = 100;
const MOST_NEW_WORDS = 2;
const FEWEST_CUE_WORDS = 4;

const list = (text) => text.trim().split(/\s+/);
const LEGS = ['Quads', 'Glutes', 'Hamstrings'];
const TRUNK = ['Core', 'Back', 'Shoulders'];

/** Words for a movement, and the muscles that can be the main one. The likeliest comes first. */
const MOVES = [
  ['press', ['Chest', 'Shoulders', 'Triceps', 'Quads', 'Glutes', 'Calves', 'Core']],
  ['push pushup pressup', ['Chest', 'Shoulders', 'Triceps', 'Quads', 'Glutes', 'Core']],
  ['pull pullup chin chinup pulldown', ['Back', 'Biceps', 'Shoulders', 'Hamstrings', 'Glutes', 'Core']],
  ['pullover', ['Back', 'Chest']],
  ['row', ['Back', 'Shoulders', 'Biceps']],
  ['curl', ['Biceps', 'Hamstrings', 'Core']],
  ['extension hyperextension', ['Triceps', 'Quads', 'Back', 'Glutes', 'Hamstrings']],
  ['pushdown pressdown skullcrusher crusher', ['Triceps', 'Back']],
  ['dip', ['Triceps', 'Chest', 'Shoulders']],
  ['kickback', ['Triceps', 'Glutes']],
  ['raise lift', ['Shoulders', 'Calves', 'Core', 'Hamstrings', 'Glutes', 'Back', 'Quads']],
  ['fly flye flies flyes crossover pecdeck', ['Chest', 'Shoulders', 'Back']],
  ['shrug', ['Back', 'Shoulders']],
  ['squat pistol wallsit', ['Quads', 'Glutes', 'Hamstrings']],
  ['lunge stepup stepdown split', ['Quads', 'Glutes', 'Hamstrings']],
  ['deadlift rdl goodmorning', ['Hamstrings', 'Glutes', 'Back', 'Quads']],
  ['thrust bridge hinge', ['Glutes', 'Hamstrings', 'Core']],
  ['nordic', ['Hamstrings', 'Quads']],
  ['swing', ['Glutes', 'Hamstrings', ...TRUNK]],
  ['muscleup', ['Back', 'Triceps', 'Chest', 'Shoulders', 'Biceps']],
  ['prayer', ['Back', 'Core']],
  ['climb', ['Back', 'Biceps', 'Core']],
  ['clean snatch jerk thruster getup', [...LEGS, ...TRUNK, 'Chest', 'Triceps']],
  ['abduction adduction clamshell', ['Glutes', 'Quads', 'Hamstrings']],
  [
    'crunch situp vsit lsit plank hollow deadbug rollout woodchop chop climber legraise',
    ['Core', 'Shoulders', 'Quads'],
  ],
  [
    'twist rotation hold carry crawl drag hang hanging handstand flag lever planche',
    [...TRUNK, ...LEGS, 'Chest', 'Biceps', 'Triceps', 'Calves'],
  ],
  [
    'burpee jump jack hop bound skater sprawl slam throw toss sled prowler tyre sledgehammer battle',
    [...LEGS, ...TRUNK, 'Calves', 'Chest'],
  ],
  ['superman birddog', ['Back', 'Core', 'Glutes']],
  // Yoga, Pilates and mobility
  [
    `pose stretch asana savasana vinyasa chaturanga salutation warrior cobra pigeon sphinx locust downdog updog catcow
    camel boat crow wheel triangle plough headstand shoulderstand teaser hundred bow mobility opener lizard butterfly`,
    ['Core', ...MUSCLES],
  ],
].flatMap(([words, muscles]) => list(words).map((word) => [word, muscles]));
const MOVE_WORDS = new Map(MOVES);

/** Two words that say it together. */
const PHRASES = {
  'good morning': 'goodmorning',
  'step up': 'stepup',
  'step down': 'stepdown',
  'sit up': 'situp',
  'v up': 'vsit',
  'to bar': 'legraise',
  'get up': 'getup',
  'muscle up': 'muscleup',
  'chin up': 'chinup',
  'pull up': 'pullup',
  'push up': 'pushup',
  'press up': 'pressup',
  'pull down': 'pulldown',
  'push down': 'pushdown',
  'press down': 'pressdown',
  'kick back': 'kickback',
  'pec deck': 'pecdeck',
  'skull crusher': 'skullcrusher',
  'wall sit': 'wallsit',
  'v sit': 'vsit',
  'l sit': 'lsit',
  'cat cow': 'catcow',
  'bird dog': 'birddog',
  'dead bug': 'deadbug',
  'dead lift': 'deadlift',
  'down dog': 'downdog',
  'downward dog': 'downdog',
  'facing dog': 'downdog',
  'child pose': 'pose',
  'farmer walk': 'carry',
  'band walk': 'abduction',
  'monster walk': 'abduction',
  'crab walk': 'crawl',
  'bear walk': 'crawl',
  'duck walk': 'squat',
  'wall walk': 'handstand',
};

/** Which muscles a word for a part of the body points at. */
const BODY = {
  chest: ['Chest'],
  pec: ['Chest'],
  back: ['Back'],
  lat: ['Back'],
  trap: ['Back'],
  shoulder: ['Shoulders'],
  delt: ['Shoulders'],
  lateral: ['Shoulders'],
  bicep: ['Biceps'],
  tricep: ['Triceps'],
  arm: ['Biceps', 'Triceps'],
  wrist: ['Biceps'],
  forearm: ['Biceps'],
  leg: ['Quads', 'Hamstrings', 'Glutes', 'Core'],
  quad: ['Quads'],
  thigh: ['Quads', 'Hamstrings'],
  knee: ['Quads', 'Core'],
  hamstring: ['Hamstrings'],
  ham: ['Hamstrings'],
  glute: ['Glutes'],
  hip: ['Glutes'],
  calf: ['Calves'],
  heel: ['Calves'],
  toe: ['Calves'],
  ankle: ['Calves'],
  ab: ['Core'],
  core: ['Core'],
  oblique: ['Core'],
  pallof: ['Core'],
  hyper: ['Back', 'Glutes'],
  tibialis: ['Calves'],
  jm: ['Triceps'],
  overhead: ['Shoulders', 'Triceps'],
  arnold: ['Shoulders'],
  military: ['Shoulders'],
  landmine: ['Shoulders', 'Chest'],
  french: ['Triceps'],
};

/** Everything else a gym puts in a name. */
const GYM_WORDS = new Set([
  ...Object.keys(BODY),
  ...list(`
    barbell dumbbell kettlebell cable machine smith band banded resistance bodyweight weighted plate trap hex ez bar
    bench box rack ring trx suspension ball swiss medicine stability bosu wall floor sled rope handle strap belt block
    chain vest foam roller towel pole mat tower chair step gym ghd reverse hyper db bb kb bw ohp
    incline decline flat seated standing lying kneeling half tall prone supine bent over under side front rear hanging
    chest supported unsupported single double one two arm leg alternating alternate unilateral bilateral wide narrow
    close grip neutral hammer overhand underhand pronated supinated mixed hook high low mid upper lower full partial
    range deep parallel paused pause tempo slow fast explosive power hang eccentric negative isometric static dynamic
    constant tension drop cluster rest speed heavy light deficit elevated raised assisted behind neck to from in out
    on with and the a of for up down forward backward backwards sideways inward outward through across open closed
    kneel stand sit lie straight stiff bent legged armed body weight free loaded unloaded back sumo conventional
    romanian bulgarian russian turkish french spanish german cossack viking military preacher concentration spider
    drag zottman bayesian goblet zercher hack sissy belt pendlay seal meadows kroc yates gorilla helms arnold bradford
    cuban larsen spoto jm tate svend z y t w i v l x o ytw iyt guillotine hatfield jefferson anderson lu copenhagen
    nordic pallof turkish farmer suitcase waiter bottoms bear crab spider mountain climbing bicycle flutter scissor
    windshield wiper toes elbow knees feet hand palm face scapular scap external internal rotator cuff wood dead bug
    bird dog cat cow child happy baby superman hollow frog donkey dragon rep fire hydrant monster walk duck wave walking running
    archer clap clapping diamond hindu dive bomber pike typewriter commando negative jumping broad tuck star lateral
    curtsy crossback cross body around world iron human bow half moon mountain tree eagle dancer garland pyramid
    extended revolved supported reclined seated crescent low facing downward upward dolphin sun figure four neck
    spine spinal thoracic hip flexor flexion groin split splits pancake couch windmill gluteus soleus tibialis
    tibia anterior posterior serratus rhomboid trapezius deltoid pectoral latissimus brachialis erector abdominal
    number version variation style point stance foot footed heels weighted reach reaching press pull push
  `),
]);

/** Cardio has a place of its own, where minutes count and not reps. */
const CARDIO = new Set(
  list(`run running jog jogging walk walking cycling cycle bike biking treadmill elliptical swim swimming football
    rowing rower skipping dance dancing zumba spinning hike hiking tennis cricket badminton basketball boxing stairs
    stairmaster cardio marathon rugby squash netball golf`),
);

/** The likeliest things that are not exercise, some of them one letter from a word that is. */
const NOT_EXERCISE = new Set(
  list(`pizza burger chip food eat eating lunch brunch dinner breakfast snack cake chocolate crisp kebab curry chicken
    beer wine vodka whisky drink drinking alcohol coffee tea smoke smoking vape sleep sleeping nap bed sofa netflix tv
    television film movie youtube tiktok instagram facebook phone laptop computer xbox playstation game gaming fifa
    homework school exam office job meeting email money cash bitcoin shop shopping cook cooking kitchen dish laundry
    hoover hoovering ironing dress shirt car bus train plane holiday party pub girlfriend boyfriend wife husband mum
    dad friend boss teacher politics president king queen gun knife bomb kill murder die suicide drug weed cocaine
    asdf qwerty test testing hello hi lol blah foo bar123 lorem ipsum nothing something anything whatever random stuff
    thing name exercise workout untitled none null undefined poo poop wee toilet nose bogey scratching sitting couchsurfing`),
);
const RUDE_STARTS = list('fuck shit cunt wank porn nigg fagg rape');
const RUDE = new Set(
  list(
    'bitch dick cock cocks penis vagina arse arsehole ass asshole sex sexy tit tits bollocks twat slut whore nazi hitler prick boob boobs',
  ),
);

/** Verbs and words that say how a body moves. A line on how it is done needs two of them, or of the gym's words. */
const HOW_WORDS = new Set(
  list(`push pull lift lower raise press hold bend straighten squeeze keep stand sit lie lean turn rotate twist drive
    bring move step reach extend stretch breathe brace drop curl swing slide grip slowly weight floor arms legs knees
    hips shoulders elbows hands feet back chest head body heels palms wrists stomach core thighs ankles toes`),
);

const isVowel = /[aeiouy]/;
/** "Presses", "flies" and "calves" say the same as "press", "fly" and "calf". */
function toSingular(word) {
  if (word === 'calves') return 'calf';
  if (word === 'ups') return 'up';
  if (/(ss|sh|ch|x)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  return word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word;
}

/** One letter wrong, missing, extra, or two swapped. Short words have to be right. */
function isTypoOf(word, right) {
  if (right.length < 5 || word[0] !== right[0] || Math.abs(word.length - right.length) > 1) return false;
  let i = 0;
  while (i < word.length && word[i] === right[i]) i++;
  const [a, b] = [word.slice(i), right.slice(i)];
  return (
    a.slice(1) === b.slice(1) ||
    a.slice(1) === b ||
    a === b.slice(1) ||
    (a[0] === b[1] && a[1] === b[0] && a.slice(2) === b.slice(2))
  );
}

function looksRandom(word) {
  return (
    !isVowel.test(word) ||
    /(.)\1\1/.test(word) ||
    /[^aeiouy]{5}/.test(word) ||
    /^(asd|qwe|zxc|sdf|jkl)/.test(word)
  );
}

const toWords = (text) =>
  text
    .toLowerCase()
    .replace(/[’']s?\b/g, '')
    .split(/[^\p{L}\d]+/u)
    .filter(Boolean);

/** Every movement in the words, and the words that nobody here knows. */
function readName(name) {
  const words = toWords(name).map((word) => (MOVE_WORDS.has(word) ? word : toSingular(word)));
  const moves = [];
  const isRead = words.map(() => false);
  words.forEach((word, i) => {
    const phrase = PHRASES[`${word} ${words[i + 1]}`];
    if (!phrase) return;
    moves.push(phrase === 'carry' ? 'carry' : phrase);
    isRead[i] = isRead[i + 1] = true;
  });
  words.forEach((word, i) => {
    if (isRead[i] || (GYM_WORDS.has(word) && !MOVE_WORDS.has(word)) || /^\d+s?$/.test(word)) return;
    const move = MOVE_WORDS.has(word) ? word : [...MOVE_WORDS.keys()].find((right) => isTypoOf(word, right));
    if (!move) return;
    moves.push(move);
    isRead[i] = true;
  });
  const isKnown = (word) =>
    GYM_WORDS.has(word) || /^\d+s?$/.test(word) || [...GYM_WORDS].some((right) => isTypoOf(word, right));
  return { words, moves, unknown: words.filter((word, i) => !isRead[i] && !isKnown(word)) };
}

/** The muscles that can be the main one, the likeliest first. Empty when no movement was found. */
export function suggestMuscles(name) {
  const { words, moves } = readName(name);
  if (!moves.length) return [];
  const byMove = [...new Set(moves.flatMap((move) => MOVE_WORDS.get(move)))];
  const byBody = [...new Set(words.flatMap((word) => BODY[word] ?? []))];
  // "Leg curl" is for the hamstrings, although a curl alone is for the biceps.
  const both = byBody.filter((muscle) => byMove.includes(muscle));
  const [first] = moves;
  if (first === 'curl' && words.includes('leg')) both.unshift('Hamstrings');
  return [...new Set([...both, ...byMove, ...byBody])];
}

const hasLink = (text) => /https?:|www\.|\.(com|net|org|io|uk|co)\b|@/i.test(text);
const isRude = (text) =>
  toWords(text).some((word) => RUDE.has(word) || RUDE_STARTS.some((start) => word.startsWith(start)));

const toKey = (name) => toWords(name).map(toSingular).join('');
/** The exercise that already has this name, so nobody makes it twice. */
export const findSame = (name, made = [], exceptId = null) =>
  [...EXERCISES, ...made].find(
    (exercise) =>
      exercise.id !== exceptId &&
      [exercise.name, ...(SAME_AS[exercise.id] ?? [])].some((known) => toKey(known) === toKey(name)),
  ) ?? null;

export const tidy = (text) => {
  const plain = String(text ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
  return plain && plain[0].toUpperCase() + plain.slice(1);
};

/**
 * Is this the name of an exercise?
 * @returns {{ problem: string, field: 'name'|'cue', word?: string, same?: object } | null} Null when it is.
 */
export function checkName(rawName, rawCue = '', made = [], exceptId = null) {
  const name = tidy(rawName);
  const cue = tidy(rawCue);
  const wrong = (problem, more = {}) => ({ problem, field: 'name', ...more });
  if (!name) return wrong('empty');
  if (name.length < NAME_LENGTH.least) return wrong('short');
  if (name.length > NAME_LENGTH.most) return wrong('long');
  if (isRude(name)) return wrong('rude');
  if (hasLink(name)) return wrong('link');
  if (!/^[\p{Script=Latin}\d' ’()/&.,+°-]+$/u.test(name) || !/\p{L}{2}/u.test(name)) return wrong('signs');

  const same = findSame(name, made, exceptId);
  if (same) return wrong('same', { same });

  const { words, moves, unknown } = readName(name);
  const other = words.find((word) => NOT_EXERCISE.has(word) || NOT_EXERCISE.has(`${word}s`));
  if (other) return wrong('other', { word: other });
  if (!moves.length) {
    if (words.some((word) => CARDIO.has(word))) return wrong('cardio');
    return wrong(unknown.some(looksRandom) ? 'random' : 'noMove');
  }
  const random = unknown.find(looksRandom);
  if (random) return wrong('random', { word: random });
  if (unknown.length > MOST_NEW_WORDS) return wrong('tooNew');

  if (cue.length > CUE_LENGTH) return { problem: 'cueLong', field: 'cue' };
  if (cue && (isRude(cue) || hasLink(cue))) return { problem: isRude(cue) ? 'rude' : 'link', field: 'cue' };
  if (unknown.length) {
    const said = toWords(cue);
    const useful = said.filter(
      (word) => HOW_WORDS.has(word) || GYM_WORDS.has(toSingular(word)) || MOVE_WORDS.has(word),
    );
    const isOther = said.some((word) => NOT_EXERCISE.has(toSingular(word)) && !HOW_WORDS.has(word));
    if (said.length < FEWEST_CUE_WORDS || new Set(useful).size < 2 || isOther) {
      return { problem: 'explain', field: 'cue', word: unknown[0] };
    }
  }
  return null;
}

export const KITS = {
  barbell: { equipment: 'g', load: true, barbell: true },
  dumbbell: { equipment: 'd', load: true },
  machine: { equipment: 'g', load: true },
  body: { equipment: 'b', load: false },
};
export const getKit = ({ equipment, barbell }) =>
  barbell ? 'barbell' : ({ d: 'dumbbell', b: 'body' }[equipment] ?? 'machine');

const LOWER = ['Quads', 'Hamstrings', 'Glutes', 'Calves'];

/** The kind of movement, so the rest times, the order and the alternatives fit. */
function getPattern(name, muscle) {
  const { moves } = readName(name);
  const isOneOf = (words) => moves.some((move) => list(words).includes(move));
  switch (muscle) {
    case 'Chest':
      return 'hpush';
    case 'Back':
      return isOneOf('pull pullup chin chinup pulldown pullover') ? 'vpull' : 'hpull';
    case 'Shoulders':
      return isOneOf('press push handstand jerk snatch') ? 'vpush' : isOneOf('row pull') ? 'rear' : 'side';
    case 'Biceps':
      return 'bi';
    case 'Triceps':
      return 'tri';
    case 'Quads':
      return isOneOf('lunge stepup stepdown split') ? 'lunge' : 'squat';
    case 'Hamstrings':
      return isOneOf('curl nordic') ? 'ham' : 'hinge';
    case 'Glutes':
      return isOneOf('lunge stepup split') ? 'lunge' : 'hinge';
    case 'Calves':
      return 'calf';
    default:
      return 'core';
  }
}

/**
 * Checks all of the answers and makes the exercise.
 * @param {{ name: string, muscle: string, helpers: string[], kit: string, timed: boolean, low: number, high: number,
 *   sets: number, rest: number, cue: string }} answers
 * @returns {{ problem: object } | { exercise: object, slot: { sets: number, reps: [number, number], rest: number } }}
 */
export function makeExercise(answers, id, made = []) {
  const problem = checkName(answers.name, answers.cue, made, id);
  if (problem) return { problem };
  const name = tidy(answers.name);
  const { muscle, kit, timed, sets, rest } = answers;
  if (!MUSCLES.includes(muscle)) return { problem: { problem: 'muscle', field: 'muscle' } };
  const suited = suggestMuscles(name);
  if (!suited.includes(muscle))
    return { problem: { problem: 'wrongMuscle', field: 'muscle', muscles: suited } };
  if (!KITS[kit]) return { problem: { problem: 'kit', field: 'kit' } };
  const reps = [answers.low, answers.high];
  const { least, most } = timed ? LIMITS.seconds : LIMITS.reps;
  const isWhole = (value) => Number.isInteger(value);
  if (!reps.every((value) => isWhole(value) && value >= least && value <= most) || reps[0] > reps[1]) {
    return { problem: { problem: timed ? 'seconds' : 'reps', field: 'reps' } };
  }
  const isIn = (value, limits) => isWhole(value) && value >= limits.least && value <= limits.most;
  if (!isIn(sets, LIMITS.sets)) return { problem: { problem: 'sets', field: 'sets' } };
  if (!isIn(rest, LIMITS.rest)) return { problem: { problem: 'rest', field: 'rest' } };
  const { equipment, load, barbell } = KITS[kit];
  const helpers = [...new Set(answers.helpers)].filter(
    (other) => MUSCLES.includes(other) && other !== muscle,
  );
  return {
    exercise: {
      id,
      name,
      pattern: getPattern(name, muscle),
      equipment,
      reps,
      load: !load ? null : equipment === 'd' ? 'dumbbell' : LOWER.includes(muscle) ? 'lower' : 'upper',
      muscles: [muscle, ...helpers.slice(0, MOST_HELPERS)],
      cue: tidy(answers.cue),
      made: true,
      ...(barbell && { barbell }),
      ...(timed && { timed }),
    },
    slot: { sets, reps, rest },
  };
}

export const isOwnId = (id) => /^own-[a-z0-9]{4,12}$/.test(id);
const isRange = (reps) => Array.isArray(reps) && reps.length === 2 && reps.every(Number.isFinite);

/** What was saved, without anything damaged: a row from elsewhere must not stop the app from opening. */
export const readMade = (profile) =>
  Object.entries(profile?.made ?? {}).flatMap(([id, exercise]) => {
    const isFine =
      isOwnId(id) &&
      typeof exercise?.name === 'string' &&
      typeof exercise.pattern === 'string' &&
      ['g', 'd', 'b'].includes(exercise.equipment) &&
      [null, 'lower', 'upper', 'dumbbell'].includes(exercise.load) &&
      isRange(exercise.reps) &&
      exercise.muscles?.length > 0 &&
      exercise.muscles.every((muscle) => MUSCLES.includes(muscle)) &&
      !isRude(exercise.name);
    return isFine ? [{ ...exercise, id, name: exercise.name.slice(0, NAME_LENGTH.most), made: true }] : [];
  });

/** Stands in for an exercise that is in a workout, and nowhere else any more. */
export const createLost = ({ id, name, sets }) => ({
  id,
  name: (typeof name === 'string' && name.slice(0, NAME_LENGTH.most)) || 'Your own exercise',
  pattern: 'core',
  equipment: 'g',
  reps: [8, 12],
  load: sets.some(({ w }) => w) ? 'upper' : null,
  muscles: ['Core'],
  cue: '',
  made: true,
  isGone: true,
});
