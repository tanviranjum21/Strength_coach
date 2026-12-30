/** Shown once, when a new plan has been made: what it is for, and the first small step. */
import { formatList } from '../../content/format.js';
import { describeWhys } from '../../content/start.js';
import { getHabitName } from '../../content/steps.js';
import { describeWeek } from '../../content/training.js';
import { getHoldReason } from '../../domain/health.js';
import { getHabitKeys, getWhys } from '../../domain/steps.js';
import { doesLift, getWeekGoal } from '../../domain/training.js';
import { getName, getProfile } from '../../services/selectors.js';
import { barbell } from '../components/barbell.js';
import { fold } from '../components/fold.js';
import { ownPlanInvite } from '../components/own-plan-invite.js';
import { healthChanges, holdNotice } from '../components/health.js';
import { programmePlan } from '../components/programme.js';
import { goalTargets, weekOverview } from '../components/plan-summary.js';
import { html } from '../html.js';

const lowerFirst = (text) => text[0].toLowerCase() + text.slice(1);

export const readyView = {
  tab: 'today',
  render() {
    const profile = getProfile();
    const name = getName();
    const habits = getHabitKeys(profile);
    const isLifting = doesLift(profile);
    const isOnHold = getHoldReason(profile);
    return html`
      <section class="hero">
        <div class="container hero__grid">
          <div class="hero__copy">
            <h1>${name ? `${name}, your` : 'Your'} plan is ready</h1>
            <p class="lead">
              It is for ${describeWhys(getWhys(profile))}. Each day I show you one small step, then the next.
            </p>
            <div class="cluster">
              <a class="button button--accent button--large" href="#today">Start day one</a>
              ${
                isLifting &&
                !isOnHold &&
                html`<button
                  type="button"
                  class="button button--ghost button--large"
                  data-action="workout:start"
                >
                  Go straight to a workout
                </button>`
              }
            </div>
          </div>
          ${barbell(0, habits.length + 1)}
        </div>
      </section>
      ${holdNotice(profile)} ${programmePlan()}
      ${isLifting && profile.level !== 'new' && html`<div class="container own-invite">${ownPlanInvite()}</div>`}
      <section class="container section">
        <h2>What we agreed</h2>
        <ul class="list">
          <li>
            <b>Every day:</b>
            ${lowerFirst(formatList(habits.map((key) => lowerFirst(getHabitName(key, profile)))))}.
          </li>
          ${getWeekGoal(profile).total > 0 && html`<li><b>Every week:</b> ${lowerFirst(describeWeek(profile))}.</li>`}
          <li><b>On a rough day:</b> you choose. Training, one gentle thing or rest all count.</li>
        </ul>
        ${
          getWhys(profile).includes('private') &&
          html`<div class="panel ready__private">
            <h3>Your own short plan</h3>
            <p>A few private questions make it fit you. Today is a good day for them, or tomorrow.</p>
            <a class="button" href="#kegels">Set up my exercises</a>
          </div>`
        }
      </section>
      ${healthChanges(profile)}
      ${
        isLifting &&
        html`<div class="container folds">
          ${fold({ id: 'targets', title: 'Your training targets', note: 'Cardio and protein', body: goalTargets(profile) })}
          ${fold({ id: 'week', title: 'Your workouts', note: describeWeek(profile), body: weekOverview(profile) })}
        </div>`
      }
    `;
  },
};
