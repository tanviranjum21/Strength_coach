/** The Sunday letter: what went well, what got in the way, and one change for the next week. */
import { REASON_TEXT } from '../../content/barriers.js';
import { LETTER_CHANGES, describeWeekBest, getChangeTitle } from '../../content/coach.js';
import { formatShortDate, pluralize } from '../../content/format.js';
import { WEEKDAYS } from '../../content/options.js';
import { addDays } from '../../domain/dates.js';
import { agreeToChange, getMyLetter, hasAgreed, markLetterRead } from '../../services/coach.js';
import { getName } from '../../services/selectors.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';
import { showToast } from '../toast.js';

const emptyLetter = html`
  <section class="hero">
    <div class="container container--narrow section">
      <h1>Your Sunday letter</h1>
      <p class="lead">
        The first one comes after your first week. It is short: what went well, what got in the way, and one
        change.
      </p>
    </div>
  </section>
`;

function wentWell({ shownUp, trained, goal, ...letter }) {
  const lines = [
    describeWeekBest({ ...letter, trained }),
    `You showed up on ${pluralize(shownUp, 'day')}.`,
    goal > 0 && !letter.best && `You trained on ${pluralize(trained, 'day')}, and ${goal} was the plan.`,
  ].filter(Boolean);
  return html`<ul class="list">
    ${lines.map((line) => html`<li>${line}</li>`)}
  </ul>`;
}

function gotInTheWay({ top, day, trained, goal }) {
  if (top) return `You said it yourself: ${REASON_TEXT[top].toLowerCase()} came up most.`;
  if (trained >= goal) return 'Nothing much, by the look of it.';
  return day === null
    ? 'I cannot tell from your log. When you tap Not today, you can say why in one tap.'
    : `${WEEKDAYS[day]} is usually your hardest day.`;
}

function changeCard(letter) {
  const { text, yes } = LETTER_CHANGES[letter.change];
  const isAgreed = hasAgreed(letter);
  return html`
    <div class="panel" id="letter-change">
      <h3>${getChangeTitle(letter)}</h3>
      <p>${text}</p>
      ${
        yes &&
        (isAgreed
          ? html`<p role="status">
              <b>Agreed.</b> It is in your plan from ${formatShortDate(letter.target)}.
            </p>`
          : html`<button type="button" class="button button--primary" data-action="letter:agree">
                ${yes}
              </button>
              <p class="small muted">Or leave it. Nothing changes unless you say so.</p>`)
      }
      ${letter.change === 'pain' && html`<a class="button" href="#setup">Change my setup</a>`}
    </div>
  `;
}

export const letterView = {
  tab: 'today',
  render() {
    const letter = getMyLetter();
    if (!letter) return emptyLetter;
    return html`
      <section class="hero">
        <div class="container container--narrow section">
          <h1>Dear ${getName() || 'you'}</h1>
          <p class="lead">
            ${formatShortDate(letter.monday)} to ${formatShortDate(addDays(letter.monday, 6))}
          </p>
        </div>
      </section>
      <div class="container--narrow today__rest">
        <section class="container section">
          <h2>What went well</h2>
          ${wentWell(letter)}
          <h2>What got in the way</h2>
          <p>${gotInTheWay(letter)}</p>
          <h2>One change</h2>
          ${changeCard(letter)}
          <p class="cluster"><a href="#week">Plan my week</a> <a href="#today">Back to Today</a></p>
        </section>
      </div>
    `;
  },
  mount() {
    const letter = getMyLetter();
    if (letter) markLetterRead(letter.monday);
  },
};

onActions({
  'letter:agree'() {
    const undo = agreeToChange(getMyLetter());
    renderInPlace(null);
    showToast('Agreed.', () => {
      undo();
      renderInPlace();
    });
  },
});
