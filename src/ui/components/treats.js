/** "Had a treat today?" on Today, and what it changes. */
import { TREAT_OPTIONS, describeTreat } from '../../content/treats.js';
import { getTreatWalk, isWellFuelled } from '../../domain/treats.js';
import { isUnwellToday } from '../../services/check-in.js';
import { createId, getProfile, today } from '../../services/selectors.js';
import { remove, save, state } from '../../services/store.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

export const getTreatToday = () => state.days[today()]?.treat ?? null;
const getWalk = () => getTreatWalk(getTreatToday(), getProfile(), { isUnwell: isUnwellToday() });
const hasWalked = (minutes) =>
  Object.values(state.cardio).some(
    ({ date, type, min }) => date === today() && type === 'Walk' && min >= minutes,
  );

function walkButton(walk) {
  if (hasWalked(walk)) return html`<p><b>Walk done.</b> It counts towards your cardio this week.</p>`;
  return html`
    <button type="button" class="button" id="treat-walk" data-action="treat:walk">
      I walked for ${walk} minutes
    </button>
  `;
}

function advice(treat) {
  const walk = getWalk();
  const isFuelled = isWellFuelled(state.days, getProfile(), today()) && !isUnwellToday() && walk > 0;
  return html`
    <div class="treats__advice" role="status">
      ${describeTreat(treat, { walk, isFuelled }).map((line) => html`<p>${line}</p>`)}
    </div>
    ${walk > 0 && walkButton(walk)}
  `;
}

export function treatPanel() {
  const treat = getTreatToday();
  return html`
    <section class="container section treats" id="treats">
      <h2>Had a treat today?</h2>
      <div class="cluster" role="group" aria-label="Treat today">
        ${TREAT_OPTIONS.map(
          ({ value, label }) => html`
            <button
              type="button"
              class="segmented__option"
              id="treat-${value}"
              data-action="treat:choose"
              data-value="${value}"
              aria-pressed="${treat === value ? 'true' : 'false'}"
            >
              ${label}
            </button>
          `,
        )}
      </div>
      ${treat && advice(treat)}
    </section>
  `;
}

onActions({
  /** A second tap takes it back. */
  'treat:choose'({ dataset }) {
    const date = today();
    const treat = getTreatToday() === dataset.value ? null : dataset.value;
    save(`days/${date}`, { ...state.days[date], date, treat });
    renderInPlace();
  },
  'treat:walk'() {
    const key = `cardio/${createId()}`;
    save(key, { date: today(), type: 'Walk', min: getWalk(), hard: false });
    renderInPlace('treats');
    showToast('Walk added to your cardio.', () => {
      remove(key);
      renderInPlace();
    });
  },
});
