<a href="https://my-strength-coach.vercel.app"><img src="docs/images/banner.png" alt="Strength Coach. Tells you what to lift next, and why. Built around your goal and your health." /></a>

<p align="center">
  <a href="https://my-strength-coach.vercel.app"><b>Open the app</b></a>
  &nbsp;&nbsp;|&nbsp;&nbsp; <a href="#how-it-decides-your-next-set">How it decides</a> &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="#run-it-yourself">Run it yourself</a> &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="docs/architecture.md">Architecture</a>
</p>

<p align="center">
  <a href="https://github.com/tanviranjum21/Strength_coach/actions/workflows/ci.yml"><img src="https://github.com/tanviranjum21/Strength_coach/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
</p>

Most workout apps are a notebook: you write down what you did. Strength Coach works the other way round. It
tells you the exact weight and reps for every set, explains the reason in one line, and adjusts after each
workout. It also asks about your health first, and changes the plan if it needs to.

|                                                                     Say how today is                                                                     |                                                               Know what is next                                                                |                                                                  Tick sets as you go                                                                  |                                                           Watch yourself get stronger                                                           |                                                              See your health beside it                                                               |
| :------------------------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/images/check-in.png" width="170" alt="Check-in screen: how long have you got, what can you train with, anything sore, how do you feel" /> | <img src="docs/images/today.png" width="170" alt="Today screen: two of four plates loaded, an 8 day streak, and Full body A in three sizes" /> | <img src="docs/images/workout.png" width="170" alt="Workout screen: barbell back squat with two of three sets done and a rest timer counting down" /> | <img src="docs/images/progress.png" width="170" alt="Progress screen: you have lifted about 2 empty Concordes, and the plates earned so far" /> | <img src="docs/images/readings.png" width="170" alt="Health readings screen: blood pressure falling over five weeks with a mark for each workout" /> |

<sub>Screens show sample data.</sub>

## What it does

- **Starts with why you came.** Strength, weight, calm, stiffness, a private problem or just a healthier life: pick as many as
  you like. Your answers, your age and how life is now decide what it suggests.
- **Builds a habit, one small step at a time.** Today shows a single thing to do: a glass of water, a walk, bed on time, or
  your workout. On a rough day you choose: train or do one gentle thing, and the day counts, or rest.
- **Learns how you keep going.** Your best time, the size you finish, your hardest day and what brings you back. You can
  correct all of it, and test a change for two weeks before you keep it.
- **Your goal as a plan.** Lose fat and keep strength, or build a healthier life, in 8, 12 or 24 weeks. Why 12 is
  suggested, with sources and limits, is in the app and in `src/content/evidence.js`. Four small parts, with no counting of what you eat. Strength stands next to the
  scales, and the scales can be hidden.
- **Bends around your life.** Mark a night shift, a trip or a day of fasting, and training moves or shrinks.
- **Writes you a Sunday letter.** What went well, what got in the way, and one change that happens only if you say yes.
- **Talks your way.** Gentle, direct or just the facts, and as little as you like.
- **Three sizes of every workout.** Just start (five minutes), short or all of it. It learns which one you finish and
  marks it, and all three are always there.
- **Learns what gets in your way.** Tap why you skipped, get something that fits, and see your own pattern over time.
- **Your habits, your way.** Choose from twelve or write your own, tie each to something you already do, and swap or add a
  step on any day.
- **Fits the workout to the day.** Ten minutes, a hotel room, a sore knee or a bad night: a few taps rebuild the workout
  around it, and every change comes with its reason. [How it adapts](#how-it-adapts-to-your-day)
- **Plans your week** around five goals, two to five training days, and a gym, dumbbells or only your body.
- **Works in a basement gym.** Install it on your phone. It opens, plans and logs without signal, and syncs later.
- **Shows you how.** Every exercise has a moving demo you can pause and drag, and the three mistakes most people make.
- **Lets you shape the plan.** Choose how the week is split, how long a workout may take, how heavy you like to lift and
  which muscles come first. Swap, add or remove any exercise.
- **Lets you build your own.** Pick your days, exercises, sets, reps and rest, and add exercises that are not in the library.
- **Tells you what to do, even on day one.** Your size, age, sex and experience give a first weight for every exercise, and a
  kind of cardio with its speed. Tap plus or minus to change it. It estimates the calories you use, set by set and day by day, unless you turn that off.
- **Has a way out of every exercise.** Not available, too hard or it hurts: it asks what you can use and offers the best
  alternative, less weight or fewer reps.
- **Times your cardio.** A countdown that says when to go slower and faster, and carries on if you leave the app.
- **Sets every target** for weight, reps, sets and rest, with warm-ups and the plates for each side of the bar.
- **Adapts to your health.** Prediabetes, type 2 diabetes, high blood pressure, high cholesterol and heart disease
  each change the plan. If something needs a GP first, the workouts wait.
- **Train your way.** Choose strength, only yoga, a mix of both, or no workouts at all. You see only what you chose.
- **Yoga made for you.** Different programmes for men and women, shaped by what you trained, what hurts, and
  pregnancy, menopause or prostate surgery. A guided player shows each pose.
- **Kegels for men and women who need them.** Seventeen pelvic floor exercises, a guided ten-minute routine and six milestones, each with a moving picture, how to do it and what to avoid. A few questions about age, erections or leaks choose the round, and show what to expect week by week.
- **Reads your numbers.** Log blood pressure or blood sugar and see them beside your workouts. A reading that is too
  high or too low closes or eases the workout. [The limits and sources](docs/health-rules.md#health-readings)
- **Makes a report for your GP.** One page with your training, weight and readings, ready to print or save as a
  PDF. It is made on your device and sent to nobody.
- **Keeps you going** with a streak that grows only when the day's list is done, pushes that know what is left of it,
  saved rest days for when life gets in the way, a badge at every milestone and a reward you
  promise yourself. Your lifting is measured in Minis, black cabs and Concordes.
- **Follows UK guidance,** with stones and pounds, mmol/L, and NHS advice on who to call.
- **Tracks what matters:** strength, body weight, protein, cardio and sets per muscle.
- **Works without signal.** Entries are kept in your browser and sent to your account when you are back online.
- **Needs no account to start.** Create one later and everything you logged moves with you.

## How it decides your next set

The method is called double progression: add reps first, then weight.

| Last time                      | Next time                            |
| ------------------------------ | ------------------------------------ |
| Never done it                  | A light first weight that fits you   |
| Every set reached the top reps | Add weight, and start the reps again |
| Somewhere inside the range     | Same weight, one more rep            |
| It felt very hard              | Repeat it before moving up           |
| Below the range twice in a row | Take 10% off and build back          |
| More than three weeks ago      | Take 10% off and ease in             |
| Five steady weeks behind you   | A lighter week (not for newcomers)   |

These rules are plain functions with no user interface in them:
[`src/domain/progression.js`](src/domain/progression.js).

## How it adapts to your day

| You say                   | Your coach                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------- |
| 10, 20 or 40 minutes      | Keeps the big lifts and the muscles you have trained least, at the pace you really train          |
| Dumbbells or no equipment | Swaps only what you cannot do, for exercises you already know where possible                      |
| Sore knees                | Replaces what loads them. After three times in five workouts, offers to protect them in your plan |
| Sore muscles              | Takes one set off them                                                                            |
| Tired                     | Lowers weight and sets, and does not hold it against your progress                                |
| Unwell                    | Sends you to rest                                                                                 |

It remembers, too: it asks about last time, and fills in the short workouts you always do on a Thursday. The rules
are in [`src/domain/check-in.js`](src/domain/check-in.js).

> [!IMPORTANT]
> Strength Coach gives general guidance, not medical advice, and no clinician has reviewed its rules. They come
> from published statements listed in [docs/health-rules.md](docs/health-rules.md). Your GP's word comes first.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
git clone https://github.com/tanviranjum21/Strength_coach.git
cd Strength_coach
npm install
npm start
```

Open http://localhost:4173. Your copy uses the live accounts until you change
[`src/config.js`](src/config.js): leave both Supabase values empty to run without accounts, or
[connect your own project](docs/deployment.md#accounts).

| Command            | What it does                                                 |
| ------------------ | ------------------------------------------------------------ |
| `npm start`        | Serves the app locally                                       |
| `npm test`         | Tests the training and health rules                          |
| `npm run test:e2e` | Drives the whole app in a real browser, with a fake Supabase |
| `npm run lint`     | Checks code and formatting                                   |
| `npm run format`   | Fixes formatting                                             |
| `npm run build`    | Writes the site to `out/`                                    |

The browser tests need Chromium once: `npx playwright install chromium`.

## How it is built

Plain JavaScript modules, HTML and CSS, with no framework. The only runtime dependency is the Supabase client.
What you read in `src/` is what runs in the browser.

```
src/
  domain/      Training and health rules. No browser, no network, fully testable.
  content/     Words: conditions, quotes, setup choices.
  services/    Saving, accounts and questions asked of the saved data.
  ui/          Router, components and one file for each screen.
  styles/      Design tokens first, then base, layout, components and screens.
supabase/      Database tables, access rules and reminders.
api/           The function on Vercel that sends phone notifications.
tests/         Unit tests for the rules, browser tests for the app.
```

Each layer may only use the ones above it, and the linter stops `domain/` from importing anything else.

- [Product requirements](docs/prd.md): who it is for, what testers told us and what changed
- [Architecture](docs/architecture.md): how data flows, and how to add a screen, an exercise or a condition
- [Design system](docs/design-system.md): the barbell, colours, type and spacing
- [Health rules](docs/health-rules.md): what changes for whom, and the sources
- [Deployment](docs/deployment.md): hosting, accounts and reminder emails

## Privacy

Every row in the database belongs to one person, and
[row-level security](supabase/schema.sql) lets only that person read it. There are no ads. Visits are
counted with Vercel Web Analytics, without cookies and without the screen people are on (`src/analytics.js`).
You can copy your workouts as CSV or delete your account, with everything in it, from inside the app. The full
notice is in [the app](https://my-strength-coach.vercel.app/privacy.html).
