/** Why the programme works, what is not known, and where to check it. */
import { EVIDENCE, EVIDENCE_FOR, EVIDENCE_LIMITS } from '../../content/evidence.js';
import { getProgrammeFor } from '../../domain/lean.js';
import { getWhys } from '../../domain/steps.js';
import { getProfile } from '../../services/selectors.js';
import { html } from '../html.js';

const section = ({ title, points, sources }) => html`
  <section class="container section evidence">
    <h2>${title}</h2>
    ${points.map((point) => html`<p>${point}</p>`)}
    <p class="small">
      Check it:
      ${sources.map(([name, url]) => html`<a href="${url}" target="_blank" rel="noopener noreferrer">${name}</a> `)}
    </p>
  </section>
`;

export const whyView = {
  tab: 'today',
  render() {
    const profile = getProfile();
    const id = profile.prog?.id ?? getProgrammeFor(getWhys(profile)) ?? 'life';
    return html`
      <section class="hero">
        <div class="container container--narrow section">
          <h1>Why this works</h1>
          <p class="lead">
            You should not have to take an app at its word. This is what it is built on, and what nobody knows
            yet.
          </p>
        </div>
      </section>
      <div class="container--narrow today__rest">
        ${EVIDENCE_FOR[id].map((key) => section(EVIDENCE[key]))}
        <section class="container section">
          <div class="panel" id="evidence-limits">
            <h2>What this does not prove</h2>
            <p>${EVIDENCE_LIMITS}</p>
          </div>
          <p><a href="#lean">My programme</a></p>
        </section>
      </div>
    `;
  },
};
