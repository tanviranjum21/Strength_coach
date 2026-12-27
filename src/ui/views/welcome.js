/** Landing page, for people without a plan. It opens with the only question that matters first. */
import { WHYS } from '../../content/start.js';
import { account } from '../../services/account.js';
import { barbell } from '../components/barbell.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { startWith } from './setup.js';

const EXAMPLE_DAY = [
  ['A glass of water', 'Before your first coffee.'],
  ['Twenty minutes of movement', 'Strength, yoga or a walk. You choose which.'],
  ['In bed by 10:30pm', 'A nudge half an hour before, if you want one.'],
];

const whyButtons = () => html`
  <div class="tap-list tap-list--two">
    ${Object.entries(WHYS).map(
      ([value, { name }]) => html`
        <button
          type="button"
          class="tap-list__item"
          id="why-${value}"
          data-action="welcome:why"
          data-value="${value}"
        >
          <b>${name}</b>
        </button>
      `,
    )}
  </div>
`;

export const welcomeView = {
  render: () => html`
    <section class="hero hero--landing">
      <div class="container section">
        <h1>One small step a day, until it is just what you do</h1>
        <div class="next-step">
          <h2>What brings you here?</h2>
          ${whyButtons()}
        </div>
      </div>
    </section>
    <section class="container section split split--center">
      <div>
        <h2 class="heading-large">What a day looks like</h2>
        <ol class="list">
          ${EXAMPLE_DAY.map(
            ([title, detail]) =>
              html`<li>
                <h3>${title}</h3>
                <p class="muted">${detail}</p>
              </li>`,
          )}
        </ol>
      </div>
      <div class="panel panel--iron">${barbell(3, 3, { animate: 'all' })}</div>
    </section>
    <section class="container section columns">
      <div>
        <h2>Bad days are part of it</h2>
        <p>
          Tell me it is a rough day, and you choose: train, do one gentle thing, or rest. A day counts when
          you finish its short list. Miss one and your streak is safe. The days you finished are never taken
          away.
        </p>
      </div>
      <div>
        <h2>You see only what you want</h2>
        <p>
          Gym, yoga, pelvic floor exercises, or just better habits. Pick what fits your goal, and the rest
          stays out of your way.
        </p>
      </div>
      <div>
        <h2>It asks about your health first</h2>
        <p>
          Blood pressure, diabetes and heart conditions change your plan. This is general guidance and does
          not replace your GP’s advice.
        </p>
      </div>
    </section>
    <footer class="container site-footer">
      <span>Strength Coach</span>
      <a href="privacy.html">Privacy</a>
      ${account && html`<a href="#account">Sign in</a>`}
    </footer>
  `,
};

onActions({ 'welcome:why': ({ dataset }) => startWith(dataset.value) });
