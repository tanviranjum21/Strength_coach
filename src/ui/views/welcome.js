/** Landing page, for people without a plan. */
import { CONDITIONS } from '../../content/conditions.js';
import { EQUIPMENT, GOALS } from '../../content/options.js';
import { addDays, parseDateKey } from '../../domain/dates.js';
import { getNextTarget } from '../../domain/progression.js';
import { EXERCISES, EXERCISE_BY_ID } from '../../domain/exercises.js';
import { buildWeek } from '../../domain/schedule.js';
import { getFullCardioGoal } from '../../domain/targets.js';
import { account } from '../../services/account.js';
import { getDraft, setDraft } from '../../services/drafts.js';
import { today } from '../../services/selectors.js';
import { barbell } from '../components/barbell.js';
import { demoPlayer } from '../components/demo.js';
import { segmented } from '../components/fields.js';
import { mistakeList } from '../components/guide.js';
import { checkList } from '../components/health.js';
import { icon } from '../components/icons.js';
import { figures, weekOverview } from '../components/plan-summary.js';
import { onActions, onInputs } from '../events.js';
import { formatNumber } from '../../content/format.js';
import { $, html } from '../html.js';
import { navigate, renderInPlace } from '../router.js';

export const NO_CONDITION = 'No, I have none of these';
const NO_CONDITION_CHANGES = [
  'The standard plan for your goal, with nothing held back',
  'Full rep ranges, and weights that go up as you get stronger',
  'One quick safety question before you start',
];
const DEMO_EXERCISE = 'cpress';

/** What the visitor is trying out on the page. */
const demo = {
  exercise: 'gsq',
  days: 3,
  eq: 'g',
  focus: 'muscle',
  condition: 'none',
  weight: 40,
  reps: 10,
  effort: 'right',
};
const touched = { plan: false, saidHealthy: false };
let animatePlates = 'all';

const toOptions = (record) => Object.entries(record).map(([value, label]) => ({ value, label }));

function getDemoTarget() {
  const date = addDays(today(), -2);
  const set = { w: demo.weight, r: demo.reps, done: true };
  const session = {
    id: 'demo',
    date,
    start: parseDateKey(date).getTime(),
    status: 'done',
    unit: 'kg',
    ex: [{ id: DEMO_EXERCISE, effort: demo.effort, sets: [set, set, set] }],
  };
  const profile = { unit: 'kg', level: 'some' };
  return getNextTarget(profile, { demo: session }, { ex: DEMO_EXERCISE, sets: 3 });
}

function demoTarget() {
  const target = getDemoTarget();
  return html`
    <p>Next time on the chest press</p>
    <p class="target-card__weight">${formatNumber(target.w)} kg</p>
    <p class="target-card__sets">${target.sets} sets of ${target.r}</p>
    <p>${target.why}</p>
  `;
}

const buildButton = (style, value = '') => html`
  <button
    type="button"
    class="button ${style} button--large"
    data-action="welcome:build"
    data-value="${value}"
  >
    Build my plan
  </button>
`;

const hero = () => html`
  <section class="hero hero--landing">
    <div class="container hero__grid">
      <div class="hero__copy">
        <h1>Strength training that fits your life and your health</h1>
        <p class="lead">
          Tell us your goal, your equipment and any health conditions. You get a weekly plan with a clear
          target for every set, and it moves up as you do.
        </p>
        <div class="cluster">
          ${buildButton('button--accent')}
          ${account && html`<a class="button button--ghost button--large" href="#account">I have an account</a>`}
        </div>
        <p class="small">Free. About two minutes, and no account needed to start.</p>
      </div>
      <div class="rack">
        ${barbell(demo.days, 5, { animate: animatePlates })}
        <div class="cluster rack__days">
          <b>Days you can train</b>
          ${segmented({
            id: 'days',
            action: 'welcome:choose',
            options: [2, 3, 4, 5].map((days) => ({ value: days, label: days })),
            selected: demo.days,
            label: 'Days you can train',
          })}
        </div>
      </div>
    </div>
  </section>
`;

/** One from each part of the body, to try before signing up. */
const SHOWCASE = ['gsq', 'pushup', 'drow', 'drdl', 'bss'];

const exerciseShowcase = () => html`
  <section class="container section split split--center split--even">
    ${demoPlayer(demo.exercise)}
    <div>
      <h2 class="heading-large">See it done right before you lift</h2>
      <p>
        ${EXERCISES.length} exercises, each with a moving demo. Drag the slider to go through a rep at your
        own speed.
      </p>
      ${segmented({
        id: 'exercise',
        action: 'welcome:choose',
        options: SHOWCASE.map((id) => ({ value: id, label: EXERCISE_BY_ID[id].name })),
        selected: demo.exercise,
        label: 'Exercise',
      })}
      <h3 class="question">Three mistakes most people make</h3>
      ${mistakeList(demo.exercise)}
    </div>
  </section>
`;

function weekPreview() {
  const profile = {
    level: 'new',
    days: demo.days,
    eq: demo.eq,
    focus: demo.focus,
    unit: 'kg',
    sore: [],
    health: [],
  };
  const setCount = buildWeek(profile)
    .flatMap((workout) => workout.slots)
    .reduce((total, slot) => total + slot.sets, 0);
  const goalNames = Object.fromEntries(Object.entries(GOALS).map(([key, goal]) => [key, goal.name]));
  return html`
    <section class="container section">
      <h2 class="heading-large">Here is your week with ${demo.days} days</h2>
      <div class="filters">
        <div>
          <b>Goal</b>
          ${segmented({ id: 'focus', action: 'welcome:choose', options: toOptions(goalNames), selected: demo.focus, label: 'Goal' })}
        </div>
        <div>
          <b>Equipment</b>
          ${segmented({ id: 'eq', action: 'welcome:choose', options: toOptions(EQUIPMENT), selected: demo.eq, label: 'Equipment' })}
        </div>
      </div>
      ${figures([
        [demo.days, 'workouts'],
        [setCount, 'sets'],
        [getFullCardioGoal(profile), 'minutes of cardio'],
      ])}
      ${weekOverview(profile)}
      <p class="small muted">
        Shown for someone new to lifting. Yours also depends on your experience, sore areas and health.
      </p>
    </section>
  `;
}

const progressionDemo = () => html`
  <section class="band band--iron">
    <div class="container section split split--center">
      <div>
        <h2 class="heading-large">You always know what to lift next</h2>
        <p>Tell it how your last session went and see what it asks for.</p>
        <div class="sliders">
          <div class="slider">
            <label for="demo-weight">Last weight</label>
            <output for="demo-weight">${formatNumber(demo.weight)} kg</output>
            <input
              id="demo-weight"
              name="weight"
              type="range"
              min="10"
              max="100"
              step="2.5"
              value="${demo.weight}"
              data-input="welcome:slide"
            />
          </div>
          <div class="slider">
            <label for="demo-reps">Reps in every set</label>
            <output for="demo-reps">${demo.reps}</output>
            <input
              id="demo-reps"
              name="reps"
              type="range"
              min="5"
              max="12"
              value="${demo.reps}"
              data-input="welcome:slide"
            />
          </div>
          <div>
            <p>It felt</p>
            ${segmented({
              id: 'effort',
              action: 'welcome:choose',
              options: toOptions({ easy: 'Easy', right: 'Just right', hard: 'Very hard' }),
              selected: demo.effort,
              label: 'How it felt',
            })}
          </div>
        </div>
      </div>
      <div class="target-card" id="demo-target" aria-live="polite">${demoTarget()}</div>
    </div>
  </section>
`;

function conditionPreview() {
  const condition = CONDITIONS[demo.condition];
  const options = [
    { value: 'none', label: html`${icon('check')}${NO_CONDITION}` },
    ...Object.entries(CONDITIONS).map(([value, { name }]) => ({ value, label: html`${icon(value)}${name}` })),
  ];
  return html`
    <section class="container section" id="conditions">
      <h2 class="heading-large">Living with a health condition?</h2>
      <p>
        Most people with these conditions gain a lot from strength training. Pick one to see what changes in
        the plan, or carry on without.
      </p>
      ${segmented({ id: 'condition', action: 'welcome:choose', options, selected: demo.condition, label: 'Health condition' })}
      <div class="split split--spaced">
        ${checkList(condition?.changes ?? NO_CONDITION_CHANGES)}
        <div class="panel">
          ${
            condition
              ? html`<h3>A tip you would see</h3>
                  <p class="lead">${condition.tips[0]}</p>`
              : html`
                  <h3>Nothing to change</h3>
                  <p class="lead">Go straight ahead with your plan.</p>
                  ${buildButton('button--primary', 'healthy')}
                `
          }
        </div>
      </div>
      <details>
        <summary>Where this guidance comes from</summary>
        <p>
          American Heart Association statements on resistance training (<a
            href="https://www.ahajournals.org/doi/10.1161/CIR.0000000000001189"
            >2023</a
          >, <a href="https://www.ahajournals.org/doi/10.1161/circulationaha.107.185214">2007</a>,
          <a href="https://www.ahajournals.org/doi/10.1161/01.cir.101.7.828">2000</a>), and the American
          College of Sports Medicine and American Diabetes Association on activity with type 2 diabetes (<a
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2992214"
            >2010</a
          >, <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6908414/">2016</a>). It is general guidance and
          does not replace your GP’s advice.
        </p>
      </details>
    </section>
  `;
}

const closing = () => html`
  <section class="hero">
    <div class="container section">
      <h2 class="heading-large">Start with one workout</h2>
      <p class="lead">
        Log it, and the next one sets itself. You can also track your streak, body weight, protein and
        personal bests.
      </p>
      ${buildButton('button--accent')}
    </div>
  </section>
  <footer class="container site-footer">
    <span>Strength Coach</span>
    <a href="privacy.html">Privacy</a>
    ${account && html`<a href="#account">Sign in</a>`}
  </footer>
`;

export const welcomeView = {
  render() {
    const page = html`${hero()}${exerciseShowcase()}${weekPreview()}${progressionDemo()}${conditionPreview()}${closing()}`;
    animatePlates = null;
    return page;
  },
};

onActions({
  'welcome:choose'({ id, dataset: { name, value } }) {
    if (name === 'days') {
      animatePlates = Number(value) > demo.days ? 'last' : null;
      demo.days = Number(value);
    } else {
      demo[name] = value;
    }
    if (['days', 'eq', 'focus'].includes(name)) touched.plan = true;
    if (name === 'condition') touched.saidHealthy = value === 'none';
    renderInPlace(id);
  },
  /** Carries what was tried here into setup. A condition is never assumed from browsing. */
  'welcome:build'({ dataset }) {
    if (dataset.value === 'healthy') touched.saidHealthy = true;
    const draft = { ...getDraft('setup') };
    if (touched.plan) Object.assign(draft, { days: demo.days, eq: demo.eq, focus: demo.focus });
    if (touched.saidHealthy && !draft.health?.length) Object.assign(draft, { health: [], none: true });
    setDraft('setup', draft);
    navigate('setup');
  },
});

onInputs({
  'welcome:slide'(input) {
    demo[input.name] = Number(input.value);
    $(`output[for="${input.id}"]`).textContent =
      input.name === 'weight' ? `${formatNumber(demo.weight)} kg` : demo.reps;
    $('#demo-target').innerHTML = demoTarget();
  },
});
