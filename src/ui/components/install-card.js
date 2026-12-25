/** Offers the phone app on Today, once somebody has trained and knows they want it. */
import { getFinishedSessions } from '../../domain/schedule.js';
import { canInstallNow, getDevice, hideOffer, isInstalled, isOfferHidden } from '../../services/install.js';
import { state } from '../../services/store.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { renderInPlace } from '../router.js';

export function installCard() {
  const isPossible = canInstallNow() || getDevice() !== 'computer';
  const hasTrained = getFinishedSessions(state.sessions).length > 0;
  if (!isPossible || !hasTrained || isInstalled() || isOfferHidden()) return '';
  return html`
    <section class="container section" id="install-card">
      <div class="panel">
        <h2>Train without signal</h2>
        <p>Put Strength Coach on your home screen. It opens like any app, even in a basement gym.</p>
        <div class="cluster">
          <a class="button button--primary" href="#install">Get the app</a>
          <button type="button" class="button button--link" data-action="install:hide">Not now</button>
        </div>
      </div>
    </section>
  `;
}

onActions({
  'install:hide'() {
    hideOffer();
    renderInPlace();
  },
});
