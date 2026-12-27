/** Shows the screen named in the address, such as `#plan`. */
import { doesLift, doesYoga, wantsKegels } from '../domain/training.js';
import { account } from '../services/account.js';
import { getActiveSession, getProfile } from '../services/selectors.js';
import { countPending, isReady, state, userId } from '../services/store.js';
import { playDemos } from './components/demo.js';
import { rememberOpenFolds } from './components/fold.js';
import { $, $$ } from './html.js';

/** @typedef {{ render: () => unknown, mount?: () => void, tab?: string }} View */

/** @type {Record<string, View>} */
const views = {};
let isEditingWorkout = () => false;
let isPractising = () => false;
let canShowCardio = () => false;

export function registerViews(entries, options) {
  Object.assign(views, entries);
  isEditingWorkout = options.isEditingWorkout;
  isPractising = options.isPractising;
  canShowCardio = options.canShowCardio;
}

const LIFTING_VIEWS = ['plan', 'exercises', 'check-in'];
/** The tabs that depend on what somebody trains. */
const TAB_TESTS = {
  plan: doesLift,
  yoga: doesYoga,
  kegels: (profile) => wantsKegels(profile, state.practice),
};

const getRequestedView = () => location.hash.slice(1);

export function getCurrentView() {
  const requested = getRequestedView();
  if (requested === 'account' && account) return 'account';
  if (requested === 'install') return 'install';
  if (!getProfile()) return requested === 'setup' || userId ? 'setup' : 'welcome';
  if (requested === 'workout' && !getActiveSession() && !isEditingWorkout()) return 'today';
  if (requested === 'practice' && !isPractising()) return doesYoga(getProfile()) ? 'yoga' : 'today';
  if (requested === 'cardio' && !canShowCardio()) return 'today';
  if (LIFTING_VIEWS.includes(requested) && !doesLift(getProfile())) {
    return doesYoga(getProfile()) ? 'yoga' : 'today';
  }
  return requested !== 'welcome' && requested !== 'account' && views[requested] ? requested : 'today';
}

function updateHeader(name) {
  const isVisitor = !getProfile();
  const { classList } = document.body;
  classList.toggle('is-visitor', isVisitor);
  classList.toggle('is-practising', name === 'practice');
  // A first-time visitor has nothing to lose yet, so the "only on this device" bar can wait.
  classList.toggle(
    'has-nothing-saved',
    isVisitor && !document.documentElement.dataset.moved && !countPending(),
  );
  $('#account-link').textContent = userId ? 'Account' : 'Sign in';
  for (const link of $$('.site-nav a, #profile-link')) {
    const tab = link.hash.slice(1);
    link.hidden = !isVisitor && TAB_TESTS[tab]?.(getProfile()) === false;
    const isCurrent = tab === (views[name].tab ?? name);
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

export function render() {
  if (!isReady) return;
  const name = getCurrentView();
  rememberOpenFolds();
  $('#main').innerHTML = views[name].render();
  updateHeader(name);
  views[name].mount?.();
  playDemos();
}

/** Redraws without losing the reader's place or keyboard focus. */
export function renderInPlace(focusId = document.activeElement?.id) {
  const { scrollY } = window;
  render();
  window.scrollTo(0, scrollY);
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}

export function navigate(name) {
  if (getRequestedView() === name) render();
  else location.hash = name;
  window.scrollTo(0, 0);
}
