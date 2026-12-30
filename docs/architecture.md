# Architecture

## Layers

```mermaid
flowchart LR
  ui[ui: screens and components] --> services[services: saving and accounts]
  ui --> domain[domain: training and health rules]
  ui --> content[content: words]
  services --> domain
  services --> content
  services --> supabase[(Supabase)]
  services --> browser[(Browser storage)]
```

- `domain/` holds plain functions. The same input always gives the same answer, so the rules can be tested without
  a browser. ESLint rejects any import from outside the folder.
- `content/` holds wording: conditions, quotes, setup choices and how numbers and dates are written.
- `services/` owns everything that is saved. Nothing else writes to browser storage or Supabase.
- `ui/` draws screens from saved data. It never changes `state` directly: it calls `save()` or `remove()`.

## Saving

A change shows at once, is stored in the browser, and joins a queue in `services/store.js`. The queue is sent to
Supabase half a second later. If that fails it stays in the browser and is tried again every 15 seconds and
whenever the connection returns. Entries made before signing in move into the account.

Each saved item is one row in `public.entries`:

| Path                                             | Holds                                         |
| ------------------------------------------------ | --------------------------------------------- |
| `data/users/<user>/profile`                      | Goal, equipment, health answers, workout days |
| `data/users/<user>/lists/sessions/<id>`          | One workout with its sets and check-in        |
| `data/users/<user>/lists/{cardio,weights,days}/` | Cardio, weigh-ins and daily habits            |
| `data/users/<user>/lists/readings/<id>`          | One blood pressure or blood sugar reading     |
| `data/users/<user>/lists/practice/<id>`          | One yoga session or pelvic floor round        |

> Field names such as `eq`, `rem` or `ex` are short because they are already stored in people's logs. Renaming one
> needs a migration, so give it a clear name in code and leave the stored one alone.

## Accounts

- People sign in with a password, and nothing else. A link in an email confirms an address or lets somebody
  choose a new password, but it never signs anyone in. Sessions in the address are not used.
- What was logged without an account moves into one only after signing in with a password on that device.
- A page belongs to whoever was signed in when it opened. When that changes in another tab, it saves nothing
  more and starts afresh.
- The database checks that every row is filed under its owner, and limits the size of rows and accounts.

## Working without signal

The app installs from the browser (`manifest.webmanifest`) and opens with no connection.

- `scripts/build.js` lists every file, makes a version from their contents, and writes `service-worker.js` from
  `src/service-worker.js`. It keeps all of them on the device, fonts included. `npm start` serves the source without
  it, so local changes show at once. To try the real thing: `npm run build`, then `node scripts/serve.js out`.
- A new version is fetched in the background. `services/offline.js` moves to it when the app is opened, also
  halfway through a workout, or returned to. It never does so under somebody's hands: during a set, in a dialog or while
  typing.
- `services/offline.js` also shows an **Update** button when a new version is waiting. The website and the app are the
  same files, so one release changes both.
- What people log does not pass through the service worker. It is in browser storage, as described above.
- An iPhone gives the home screen app its own storage. A log without an account does not follow it there, so
  `ui/views/install.js` asks those people to sign in first.

To withdraw offline use, publish a `service-worker.js` that deletes its caches and unregisters itself. Deleting the
file alone leaves old copies on people's phones.

## Notifications

1. `services/push.js` asks the browser for an address and saves it with the account under `devices/<id>`.
2. Every five minutes the database (`supabase/reminders.sql`) finds who is due, puts the text in a queue, and calls
   `api/push.mjs` on Vercel with a secret token that it made itself.
3. The function collects the queue with that token, encrypts each message for its device, and sends it. It reports
   addresses that no longer exist, and the database deletes them.
4. The service worker shows the notification.

`reminder_for()` writes the reminder before training. A person on hold for a doctor does not get it.
`nudge_for()` writes the rest: one in the morning, one two hours after a missed workout, one in the evening while the day
is not finished, a last call at 21:15 when a streak would end that night, and one half an hour before a chosen bedtime.
Each is written from what the person did: today's workout, how many are done this week, what is left (`days/<date>.left`)
and the streak at stake. It gets quieter the longer somebody is away, and stops after three weeks. A push never mentions
health, mood or a private reason for coming, and `left` leaves out Kegels and rough days.
`pause_for()` asks if everything is alright when a workout was left alone for 30 minutes before it counts, and again when
extra time is over. It opens `#today`, where the answers are. `nudge_for()` then keeps quiet in the evening, and all day after
"a break for today".

## The day, step by step

`domain/steps.js` turns the profile into a short list for today: the habits somebody chose, training when it is due, today's
part of the weekly cardio for people who lift, and Kegels for those who do them. `ui/views/today.js` shows one step at a time. Everything else that can be logged is in
`ui/views/log.js`.

- `profile.whys` (every reason for coming), `age`, `life` and `feel` come from setup and decide only what is suggested
  first. Several reasons are combined in `suggestTraining()`. `profile.why` is the main one, which reminders read, and is
  the only one in profiles from before several could be chosen. `profile.habits`,
  `bedAt` and `upAt` are what somebody agreed to.
- `days/<date>.kept` holds the answer for each step: `true` for kept, `false` for not today.
- `days/<date>.mood` is saved only with `profile.selfAgreed`. Otherwise it lives in a draft until the day is over.
- A day counts when every step is done. For bedtime and getting up an answer is enough, because last night cannot be
  done over. `settleDay()` in `services/steps.js` runs after every save and marks the day as `full`, because only that day
  knows what it asked for. Undo is the only thing that takes the mark back.
- Days before `WHOLE_DAYS_FROM` counted with one step and stay earned. `supabase/reminders.sql` repeats the rule.
- A workout of any size counts with three in four of its sets ticked. Ending it earlier leaves the step open until midnight.
- The streak forgives one missed day. Each day missed after that uses up a saved rest day, and without one the streak
  starts again. Every seventh finished day saves one, up to two. Nothing about it is stored: `getStreakState()` works it out
  from the log, and `streak_state()` in `supabase/reminders.sql` repeats it.
- The number of finished days never goes down, and the journey is measured with it.

### Rewards

All of it lives on the Journey screen, behind the flame. Today only borrows its one progress line.

- `profile.reward` is what somebody promised themselves, with the number of finished days it waits at. Ideas in
  `content/rewards.js` are never food. The name can appear in a notification.
- `ui/components/moment.js` fills the screen at a milestone or an earned reward. `profile.celebrated` makes it once only.
- `ui/components/finish.js` is the reward after a workout, cardio or a whole day. `domain/finish.js` works out the muscles, the
  gains and the milestones. `services/finish.js` keeps what was not seen yet on the device, until the end of the day.
- `ui/share-badge.js` draws a badge on the device and opens the phone's share sheet. It holds the number of days and the
  address of the app, and no name.

### A workout that was left halfway

`domain/pause.js` and `services/pause.js` hold the answers. More time sets `session.later`. A break ends the workout with
`days/<date>.pause` as `break`, and the day stays unfinished. Another day gives the session the status `moved` and a date
in `to`: it keeps its sets, is up again on that day, and `pause` is `moved`, so today can still be finished without it. That
works once for each workout (`session.moves`). `firstStart` keeps its turn in the order of workouts.

### Sizes, reasons and choices

- `domain/sizes.js` offers one workout in three sizes and suggests one, from the mood, days away, recent skips and which
  sizes were finished. It never chooses. `profile.size` is a size somebody set as their usual. Five minutes means one
  lift with less weight, and people on a gentle plan get ten minutes in its place.
- `days/<date>.reasons` holds why a step was skipped, only with `profile.reasonsAgreed`. `profile.noReasons` turns the
  question off. `domain/barriers.js` finds the pattern: the usual reason, the hardest weekday and what brings somebody back.
- `profile.own` holds habits somebody wrote, `profile.cues` what each habit is tied to, and `days/<date>.extra` and
  `dropped` what was added or swapped out for one day.

### Learning, and closing the loop

- `domain/learned.js` reads four facts from the log: time of day, workout size, hardest weekday and comeback. A correction in
  `profile.known` (or `profile.size`) always wins, and `none` means "do not use this".
- `services/coach.js` ties it together. `getSuggestedSize()` goes from the most specific reason to the least: a tired day,
  days away, how today is marked, what was agreed for the week, a trial, the hardest day, then the person.
- `days/<date>.life` marks a different day, also ahead of time. `domain/life.js` moves training off nights and days off,
  and off fasting days for people with type 2 diabetes.
- `domain/letter.js` writes the Sunday letter and picks one change. A yes saves `profile.weekly`, which counts for that one
  week. Nothing changes without a yes, and a hard week never leads to more training.
- `domain/trials.js` compares two weeks with the two before. The words never say that the change was the cause.
- `domain/lean.js` holds the programmes: `lean` for losing fat, `life` for a healthier life. `profile.prog` holds which
  one, its weeks and its start. The safety answers are never saved. Sources are in `content/evidence.js`.
- `profile.voice` and `profile.chat` set how the screens talk. Phone notifications leave out the pushier two
  for `quiet`, and do not use the voice yet.

## During a workout

- `session.at` is the exercise on screen. It is saved with the workout, so a phone that closes the app brings somebody back
  to the same place. `goBackToWork()` in `main.js` opens a workout, or a cardio timer, that is still going on.
- `domain/alternatives.js` picks what to do in place of an exercise: the same muscles, not much harder, and for pain nothing
  that loads the same joints. `content/alternatives.js` says what each one needs. Two exercises that need the same thing use
  the same words, so one "no" rules out both. Sets that were done stay in the workout as an exercise of their own.
- `services/cardio-run.js` keeps the cardio that is going on in this browser only: when it began, and how long it ran before
  the last pause. It is logged when somebody saves it.

`ui/rest-timer.js` counts down rests and held sets, and `ui/workout-clock.js` shows the time left or spent. Both work
from a stored end time, so a reload changes nothing. `ui/screen.js` keeps the screen on, until 30 minutes pass
without a touch.

## Yoga and pelvic floor training

`domain/practice.js` picks a programme and builds the session from the answers in `profile.care`. `ui/views/practice.js`
plays it, one step at a time. A session lives in memory only: leaving it stops it, a hidden page pauses it, and it is
saved once at least half was done. Yoga counts as a training day and Kegels
do not, a rule the database repeats.

`profile.train` is `lift`, `mix`, `yoga` or `none` (small habits only), and `profile.yogaDays` how often yoga is planned. `src/domain/training.js`
turns them into the tabs that show, the week's goal and what is up today. In a mix, yoga goes on the day after lifting.
Profiles from before the choice have no `train`: they keep every tab and are asked once on Today. Kegels stay out of
sight until somebody gives a reason, saved as `profile.care.kegels`.

To add a pose, describe it in `domain/poses.js` (with honest tags, because they decide who gets it) and draw it in
`content/poses.js`, then use its id in a programme.

## Drawing screens

A view is an object with `render()`, which returns markup, and an optional `mount()` for things that need the
page, such as charts. `ui/router.js` picks the view from the address, for example `#plan`.

Markup is written with the `html` tag from `ui/html.js`. It escapes every value, so a name like `<b>` is shown and
never run. Buttons name what they do with `data-action="workout:start"`, and the view that owns the action
registers it with `onActions()`. There is one click listener for the whole page.

## From plan to today's workout

`buildWeek()` makes the plan from the profile. `fitWorkout()` in `domain/check-in.js` fits one of its workouts to the
answers of the daily check-in, and `getNextTarget()` sets the weight and reps. Give it `getTrainee()`, the profile with the latest body weight, so that a
first weight fits (`domain/starting-weight.js`). The plan itself never changes for one
day. An easy day is stored with `easy: true`, so progression skips it.

The week starts from a split in `domain/splits.js`. Swaps, set counts, removed and added exercises are stored in the
profile (`swaps`, `edits`) and applied on top by `buildWeek()`, so the plan can always go back to how it was made.

A week that somebody builds themselves is `profile.myWeek`, and `profile.style` is `own` while it is in use. `buildWeek()`
then uses its days as they are, and only the health answers can change them. `myWeek.before` holds what to go back to.
The builder works on a draft (`services/own-plan.js`), so nothing changes before it is saved. Exercises of their own are in
`profile.made`. `services/known-exercises.js` adds them, and yoga poses, to the lookup of exercises. The check of a name is
`domain/own-exercise.js`, and other names for library exercises are in `domain/exercise-names.js`.

## Common changes

**Add a screen.** Create `ui/views/<name>.js` that exports a view, and register it in `main.js`.

**Add an exercise.** Add an entry to `domain/exercises.js`, two poses to `content/movements.js` and three mistakes to
`content/mistakes.js`. A test fails when one is missing. Mark it `optional` to offer it without changing any plan. The plan uses it wherever its movement pattern and
equipment fit. Never change an existing `id`.

**Add a health condition.** Add its words to `content/conditions.js`, an icon with the same key to
`ui/components/icons.js`, and its rules to `domain/health.js` and `domain/targets.js`. Record the source in
[health-rules.md](health-rules.md) and add tests.

**Change the streak rule, a habit's safety limit or a workout name.** They are repeated in `supabase/reminders.sql`, because the database
writes the reminders. Change them together.

## Tests

`tests/unit` covers the rules, including every plan that setup can produce for the riskier conditions.
`tests/e2e` drives the app in Chromium against `fake-supabase.js`, an in-memory stand-in, so tests never touch real
accounts.
