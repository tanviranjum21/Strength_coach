/** Shown once, when a new plan has been made. */
import { GOALS } from '../../content/options.js';
import { describeWeek } from '../../content/training.js';
import { getHoldReason } from '../../domain/health.js';
import { buildWeek } from '../../domain/schedule.js';
import { doesYoga } from '../../domain/training.js';
import { account } from '../../services/account.js';
import { getName, getProfile } from '../../services/selectors.js';
import { userId } from '../../services/store.js';
import { barbell } from '../components/barbell.js';
import { healthChanges, holdNotice } from '../components/health.js';
import { goalTargets, weekOverview } from '../components/plan-summary.js';
import { html } from '../html.js';

export const readyView = {
  tab: 'plan',
  render() {
    const profile = getProfile();
    const week = buildWeek(profile);
    const name = getName();
    return html`
      <section class="hero">
        <div class="container hero__grid">
          <div class="hero__copy">
            <h1>${name ? `${name}, your` : 'Your'} plan is ready</h1>
            <p class="lead">
              ${GOALS[profile.focus].name}, ${describeWeek(profile).toLowerCase()}. First up is
              ${week[0].name}.
            </p>
            <div class="cluster">
              ${
                !getHoldReason(profile) &&
                html`
                  <button
                    type="button"
                    class="button button--accent button--large"
                    data-action="workout:start"
                  >
                    Start first workout
                  </button>
                `
              }
              <a class="button button--ghost button--large" href="#today">Go to Today</a>
            </div>
          </div>
          ${barbell(0, profile.days, { labels: week.map((_, i) => String(i + 1)) })}
        </div>
      </section>
      ${holdNotice(profile)}
      <section class="container section">
        <h2>What you are aiming for</h2>
        ${goalTargets(profile)}
      </section>
      ${healthChanges(profile)}
      <section class="container section">
        <h2>Your week</h2>
        ${weekOverview(profile)}
      </section>
      ${
        doesYoga(profile) &&
        html`
          <section class="container section">
            <h2>Your yoga</h2>
            <p>Three short questions fit it to you. It is different for men and women.</p>
            <a class="button" href="#yoga">Set up my yoga</a>
          </section>
        `
      }
      ${
        account &&
        !userId &&
        html`
          <section class="container section">
            <h2>Keep it on every device</h2>
            <p>Right now your plan is only on this device. A free account saves it.</p>
            <a class="button button--primary" href="#account">Create a free account</a>
          </section>
        `
      }
    `;
  },
};
