/** Two minutes of slow breathing. It asks for nothing else, so it suits a rough day as well. */
import { getDraft } from '../../services/drafts.js';
import { onActions } from '../events.js';
import { $, html } from '../html.js';
import { getCurrentView, navigate } from '../router.js';
import { showToast } from '../toast.js';
import { keep } from './today.js';

const TICK_MS = 200;
const SECONDS = 120;
const IN_SECONDS = 4;
const OUT_SECONDS = 6;
/** Enough to count, for people who stop early. */
const ENOUGH_SECONDS = 30;

let startedAt = null;
let timer = 0;

function stop() {
  clearInterval(timer);
  startedAt = null;
}

function finish() {
  const wasEnough = startedAt !== null && Date.now() - startedAt >= ENOUGH_SECONDS * 1000;
  stop();
  navigate('today');
  if (!wasEnough) return showToast('Stay for half a minute and it counts.');
  keep(getDraft('breathe-for') ?? 'breathe');
}

function tick() {
  if (getCurrentView() !== 'breathe') return stop();
  const passed = (Date.now() - startedAt) / 1000;
  if (passed >= SECONDS) return finish();
  const inBreath = passed % (IN_SECONDS + OUT_SECONDS);
  const isIn = inBreath < IN_SECONDS;
  const text = isIn ? 'Breathe in' : 'Breathe out';
  const words = $('#breath-words');
  if (words.textContent !== text) {
    words.textContent = text;
    $('#breath').dataset.phase = isIn ? 'in' : 'out';
  }
  $('#breath-count').textContent = Math.ceil(
    isIn ? IN_SECONDS - inBreath : IN_SECONDS + OUT_SECONDS - inBreath,
  );
  $('#breath-left').textContent = `${Math.max(1, Math.ceil((SECONDS - passed) / 60))} min left`;
}

export const breatheView = {
  tab: 'today',
  render: () => html`
    <section class="container container--narrow section breathe">
      <h1 class="visually-hidden">Breathe for two minutes</h1>
      <div class="breath" id="breath" data-phase="ready">
        <div class="breath__circle"></div>
        <p class="breath__words">
          <b id="breath-words" aria-live="polite">Get comfortable</b
          ><span class="figure" id="breath-count"></span>
        </p>
      </div>
      <p class="muted" id="breath-left">2 min left</p>
      <p>Breathe through your nose if you can. If you feel dizzy, breathe as you normally do.</p>
      <button type="button" class="button button--large" data-action="breathe:finish">Finish</button>
    </section>
  `,
  mount() {
    stop();
    startedAt = Date.now();
    timer = setInterval(tick, TICK_MS);
  },
};

onActions({ 'breathe:finish': finish });
