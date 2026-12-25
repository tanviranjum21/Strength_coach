import { CONDITIONS, LOW_SUGAR_TIP } from '../../content/conditions.js';
import { HOLD_MESSAGES } from '../../content/hold-messages.js';
import { DAY_MS, parseDateKey } from '../../domain/dates.js';
import { clearHold, getHoldReason, needsGentlePlan } from '../../domain/health.js';
import { getProfile, today } from '../../services/selectors.js';
import { save } from '../../services/store.js';
import { onActions } from '../events.js';
import { formatList } from '../../content/format.js';
import { html } from '../html.js';
import { render } from '../router.js';
import { showToast } from '../toast.js';
import { icon } from './icons.js';

export const getConditions = (profile) => (profile.health || []).filter((key) => CONDITIONS[key]);
export const describeConditions = (profile) =>
  formatList(getConditions(profile).map((key) => CONDITIONS[key].name.toLowerCase()));

const mayHaveLowSugar = (profile) =>
  getConditions(profile).includes('t2') && Boolean(profile.check?.meds) && profile.check.meds !== 'no';

export const checkList = (items) => html`
  <ul class="check-list">
    ${items.map((item) => html`<li>${icon('check')}<span>${item}</span></li>`)}
  </ul>
`;

/** Stands in for the workout until a doctor has cleared the person. */
export function holdNotice(profile) {
  const reason = getHoldReason(profile);
  if (!reason) return null;
  const { title, body, confirm } = HOLD_MESSAGES[reason];
  return html`
    <section class="container section">
      <div class="notice">
        <h2>${title}</h2>
        <p>${body}</p>
        <p>Your plan is saved and ready for when you are.</p>
        <button type="button" class="button button--primary" data-action="hold:clear" data-value="${reason}">
          ${confirm}
        </button>
        ${reason.startsWith('pressure') && html`<a class="button button--link" href="#health">Log a new reading</a>`}
      </div>
    </section>
  `;
}

/** Everything the plan changes, with only the fullest version of the cardio line. */
function listChanges(profile) {
  const all = [...new Set(getConditions(profile).flatMap((key) => CONDITIONS[key].changes))];
  const isCardio = (line) => line.startsWith('150 minutes');
  const fullest = all.filter(isCardio).sort((a, b) => b.length - a.length)[0];
  return all.filter((line) => !isCardio(line) || line === fullest);
}

export function healthChanges(profile) {
  const conditions = getConditions(profile);
  if (!conditions.length) return null;
  const notes = [
    conditions.some((key) => ['t2', 'bp', 'heart'].includes(key)) &&
      'If you have kidney disease, ask your GP how much protein is right for you.',
    conditions.includes('t2') &&
      'If you have diabetic eye disease or a foot ulcer, ask your GP or diabetes nurse before you lift.',
    'This is general guidance, not medical advice. Your GP’s word comes first.',
  ].filter(Boolean);
  return html`
    <section class="container section">
      <h2>Changed for your health</h2>
      <p>For ${describeConditions(profile)}.</p>
      ${checkList(listChanges(profile))}
      <p class="small muted">${notes.join(' ')}</p>
    </section>
  `;
}

/** A new tip each day, or null without a condition. */
export function getDailyTip(profile) {
  const tips = [...new Set(getConditions(profile).flatMap((key) => CONDITIONS[key].tips))];
  if (mayHaveLowSugar(profile)) tips.push(LOW_SUGAR_TIP);
  if (!tips.length) return null;
  return tips[Math.round(parseDateKey(today()) / DAY_MS) % tips.length];
}

/** Reminders at the top of a workout. */
export function workoutSafety(profile) {
  if (!getConditions(profile).length) return null;
  const lines = [
    needsGentlePlan(profile) &&
      'Breathe out as you lift and never hold your breath. Finish each set feeling you could do four or five more.',
    mayHaveLowSugar(profile) && 'Keep something sugary with you, and stop if you feel shaky or sweaty.',
    'Stop if you feel chest pain, faint, or very short of breath, and call 999 if it does not pass.',
  ].filter(Boolean);
  return html`<div class="panel workout-safety">${lines.map((line) => html`<p>${line}</p>`)}</div>`;
}

onActions({
  'hold:clear'(button) {
    const profile = getProfile();
    const check = clearHold(profile.check, button.dataset.value, today());
    const next = { ...profile, check };
    const isStillOnHold = getHoldReason(next) !== null;
    save('profile', { ...next, hold: isStillOnHold });
    render();
    window.scrollTo(0, 0);
    showToast(isStillOnHold ? 'Saved. One more thing to check.' : 'Good to hear. Your plan is open.');
  },
});
