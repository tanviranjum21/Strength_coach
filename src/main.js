/** Starts the app. */
import './analytics.js';
import { isLeftAlone } from './domain/pause.js';
import { connect, isReady, notice, userId } from './services/store.js';
import { account } from './services/account.js';
import { hasUpdate, onUpdateChange, startOffline, updateNow, wasJustUpdated } from './services/offline.js';
import { refreshPush } from './services/push.js';
import { getCardioRun } from './services/cardio-run.js';
import { settleDay } from './services/steps.js';
import { getActiveSession } from './services/selectors.js';
import { listenForEvents, onActions } from './ui/events.js';
import { $, html } from './ui/html.js';
import { closeMenu, setUpMenu } from './ui/menu.js';
import { startRestClock } from './ui/rest-timer.js';
import { getCurrentView, navigate, registerViews, render } from './ui/router.js';
import { showToast } from './ui/toast.js';
import { accountView } from './ui/views/account.js';
import { bodyView } from './ui/views/body.js';
import { canShowCardio, cardioView, isCardioRunning, startCardioClock } from './ui/views/cardio.js';
import { breatheView } from './ui/views/breathe.js';
import { checkInView } from './ui/views/check-in.js';
import { exercisesView } from './ui/views/exercises.js';
import { habitsView } from './ui/views/habits.js';
import { healthView } from './ui/views/health.js';
import { installView } from './ui/views/install.js';
import { journeyView } from './ui/views/journey.js';
import { kegelsView } from './ui/views/kegels.js';
import { knownView } from './ui/views/known.js';
import { leanView } from './ui/views/lean.js';
import { letterView } from './ui/views/letter.js';
import { logView } from './ui/views/log.js';
import { myExerciseView, myPlanAddView } from './ui/views/my-exercises.js';
import { myPlanDayView, myPlanView } from './ui/views/my-plan.js';
import { patternView } from './ui/views/pattern.js';
import { planView } from './ui/views/plan.js';
import { isPlaying, isPractising, practiceView, stopPractice } from './ui/views/practice.js';
import { profileView } from './ui/views/profile.js';
import { progressView } from './ui/views/progress.js';
import { readyView } from './ui/views/ready.js';
import { remindersView } from './ui/views/reminders.js';
import { reportView } from './ui/views/report.js';
import { setupView, startView } from './ui/views/setup.js';
import { supportView } from './ui/views/support.js';
import { todayView } from './ui/views/today.js';
import { weekView } from './ui/views/week.js';
import { welcomeView } from './ui/views/welcome.js';
import { whyView } from './ui/views/why.js';
import { yogaView } from './ui/views/yoga.js';
import { startWorkoutClock } from './ui/workout-clock.js';
import { isEditingWorkout, stopEditing, summaryView, workoutView } from './ui/views/workout.js';

registerViews(
  {
    welcome: welcomeView,
    setup: setupView,
    body: bodyView,
    start: startView,
    ready: readyView,
    today: todayView,
    log: logView,
    habits: habitsView,
    pattern: patternView,
    known: knownView,
    week: weekView,
    letter: letterView,
    lean: leanView,
    why: whyView,
    journey: journeyView,
    breathe: breatheView,
    support: supportView,
    'check-in': checkInView,
    workout: workoutView,
    cardio: cardioView,
    summary: summaryView,
    progress: progressView,
    health: healthView,
    report: reportView,
    plan: planView,
    yoga: yogaView,
    kegels: kegelsView,
    practice: practiceView,
    exercises: exercisesView,
    'my-plan': myPlanView,
    'my-plan-day': myPlanDayView,
    'my-plan-add': myPlanAddView,
    'my-exercise': myExerciseView,
    profile: profileView,
    reminders: remindersView,
    account: accountView,
    install: installView,
  },
  { isEditingWorkout, isPractising, canShowCardio },
);

function showNotice() {
  const { moved } = document.documentElement.dataset;
  const text = moved
    ? `This site has moved to ${moved}. Create an account here first to take your log with you.`
    : notice;
  const canSignIn = account && !userId;
  $('#notice').hidden = !text;
  $('#notice .container').innerHTML = html`
    ${text} ${canSignIn && html`<a href="#account">${moved ? 'Create account or sign in' : 'Sign in'}</a>`}
  `;
}

/** Not during a workout, where nobody wants to be asked anything. */
function showUpdate() {
  $('#update').hidden = !hasUpdate() || ['workout', 'practice'].includes(getCurrentView());
}

/** Fresh data must not interrupt a workout or someone typing. */
function isMidTask() {
  const focused = document.activeElement;
  const isTyping = /^(INPUT|TEXTAREA|SELECT)$/.test(focused?.tagName) && $('#main').contains(focused);
  return (
    isPlaying() ||
    (isCardioRunning() && Boolean($('.cardio-run'))) ||
    isTyping ||
    Boolean($('#breath')) ||
    (getCurrentView() === 'workout' && Boolean($('.exercise-card')))
  );
}

onActions({ skip: () => $('#main').focus(), 'app:update': updateNow });
listenForEvents();
setUpMenu();
startRestClock();
startCardioClock();
startWorkoutClock(
  () => (getCurrentView() === 'workout' && !isEditingWorkout() ? getActiveSession() : null),
  () => isPlaying() || isCardioRunning(),
);

addEventListener('hashchange', () => {
  if (location.hash !== '#workout') stopEditing();
  if (location.hash !== '#practice') stopPractice();
  closeMenu();
  render();
  window.scrollTo(0, 0);
  showUpdate();
});

/** A tapped notification can ask something that is on Today. Somebody in the middle of a set is left alone. */
navigator.serviceWorker?.addEventListener('message', ({ data }) => {
  if (data?.open !== 'today' || !isReady) return;
  const session = getActiveSession();
  const isBusy = isMidTask() && !(session && isLeftAlone(session, Date.now()));
  if (!isBusy) navigate('today');
});

onUpdateChange(showUpdate);
if (wasJustUpdated()) showToast('Updated. You have the newest version.');
startOffline({
  isBusy: () => isMidTask() || Boolean($('#dialog')?.open || account?.isBusy || account?.isRecovering),
});

/** A phone may have closed the app during a set. It opens where somebody was, with their sets in sight. */
function goBackToWork() {
  if (location.hash) return;
  const session = getActiveSession();
  // Also when the time ran out meanwhile: it still has to be saved.
  if (getCardioRun()?.since) history.replaceState(null, '', '#cardio');
  else if (session && !isLeftAlone(session, Date.now())) history.replaceState(null, '', '#workout');
}

let isFirst = true;
connect((change) => {
  if (change === 'data' && isFirst) {
    isFirst = false;
    goBackToWork();
  }
  if (change === 'data') settleDay();
  if (change === 'notice') showNotice();
  else if (!isMidTask()) render();
  if (change === 'data') refreshPush();
});
