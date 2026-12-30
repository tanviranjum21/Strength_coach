# Product requirements: Strength Coach

Last updated 27 December 2026. This page says what the product is for, and what testers told us. How it is built is in
[architecture.md](architecture.md), and the health limits are in [health-rules.md](health-rules.md).

## The product in short

**Problem.** People who are new to exercise do not know which exercise to do, how heavy, or what to do when something goes
wrong in the gym. Most apps are a notebook: they record a workout, and assume that you know the rest.

**For whom.** Adults in the UK who want to be fitter and healthier, above all those who have never followed a plan.

**What it does.** It gives one next step at a time: what to do, how much, why, and what comes after it.

**Principles**

1. Somebody who knows nothing about exercise can use it without help.
2. One main thing to do on a screen. New features go where they are needed, not on Today.
3. Nothing a person did is ever lost.
4. A hard day still has something in it that counts.
5. Health advice follows UK guidance, and says when to see a professional.

**Not included.** Medical diagnosis, counting food, and social feeds.

## Tester feedback, round 1 (December 2026)

Two people used the app on their own phones during real gym workouts. One of them is new to the gym. They raised seven points.

| #   | Point                                                    | Priority | Status |
| --- | -------------------------------------------------------- | -------- | ------ |
| 1   | No way forward when a machine is not available           | High     | Fixed  |
| 2   | The three mistakes to avoid are too far down             | Medium   | Fixed  |
| 3   | "Finish workout" sounds like the end of the programme    | High     | Fixed  |
| 4   | Nothing says that the exercises are over and cardio next | High     | Fixed  |
| 5   | Ticked sets seem to vanish after leaving the app         | Critical | Fixed  |
| 6   | Cardio has no timer                                      | High     | Fixed  |
| 7   | An exercise is too hard and there is no clear way out    | High     | Fixed  |

"Fixed" means built and passing the automatic tests in a phone-sized browser. The testers still have to confirm it in the gym.

### 1. The machine is not available

**What we heard.** When the machine for an exercise is not free, the app should clearly say what the best alternative is. If
that needs another machine, it should ask first.

**Problem.** Gyms are busy, and a beginner does not know which exercise can stand in for another. They wait, guess or leave
it out, and the workout breaks down.

**Cause.** There was one small list, "Swap this exercise", at the very bottom of the page. It did not say which option was
best or what each needed, and it disappeared after the first ticked set.

**What changed**

- Under the instructions of each exercise that needs equipment is a button, **Not available**.
- It shows one best alternative with a picture and the muscles it works, and asks: "It needs dumbbells. Can you use that now?"
- "No" shows the next best one. Everything else that needs the same thing is left out too.
- Another choice is to do the exercise at the end, when the machine may be free.
- It is for today only, because a queue says nothing about the plan. Sets already done are kept, and there is an Undo.

**Accepted when**

- [x] Every exercise in the library has at least one alternative for somebody in a gym.
- [x] Nothing that needs equipment is put in the workout before somebody chose it with the need in view.
- [x] A change after the first set keeps that set.

### 2. The three mistakes to avoid are too far down

**What we heard.** The three things to avoid are so low that nobody sees them.

**Problem.** Knowing the common mistakes helps only before the first set. Below the last button it helps nobody.

**Cause.** The list came after the picture, the instructions, all the sets and the buttons.

**What changed.** The mistakes are now right under the name of the exercise, above the picture, as three short lines. A tap
opens how to fix each one.

**Accepted when**

- [x] All three can be read on a phone of 390 by 844 without scrolling.

### 3. "Finish workout" is confusing

**What we heard.** It is unclear whether "Finish workout" ends the whole programme or just this workout. It needs other words
and another design.

**Problem.** People fear that a tap ends their programme, or end a workout when they only meant one exercise.

**Cause.** The button had the same weight all the time, directly under the sets, next to "Discard", with nothing about the plan.

**What changed**

- Ending has its own part of the page, **Today's workout**, with a line above it and the count: "2 of 5 exercises done."
- Before the end the button is **End today's workout early**, with "This ends only today. Your plan goes on."
- When all is done it is **Finish today's workout**.
- The summary says where it stands: "That is workout 1 of 3 this week. Your plan goes on."
- "Discard" is now **Delete this workout**, and asks first when sets were done.

**Accepted when**

- [x] Every button that ends a workout says "today".
- [x] No ticked set can be deleted with one tap.

### 4. Nothing says that cardio comes next

**What we heard.** After the last exercise, the app should say by itself that the exercises are finished and it is time for
cardio.

**Problem.** After the last set the page looked the same as before. People stopped there and missed the cardio of their day.

**Cause.** The only sign was a line of text, "Finish the workout below". Cardio appeared only after two more screens.

**What changed.** The last tick opens a message: "That was the last exercise", with the sets done, the calories used, "Now
cardio: 10 min" and one main button, **Go to cardio**. That button saves the workout as well. "Not now" saves it and leaves
cardio on today's list. Without cardio that day, the button finishes the workout.

**Accepted when**

- [x] The message comes with the last set, without another tap.
- [x] One tap leads from there to cardio, and the workout is saved.

### 5. Ticked sets vanish after leaving the app

**What we heard.** After looking at another app and coming back, the sets done for that exercise were gone.

**Problem.** Nobody trusts a log that seems to lose their work. This was the most serious point.

**Cause.** Phones close apps in the background. When Strength Coach opened again, it did not know which exercise had been on
the screen. We could repeat this: with every set of an exercise ticked, it came back on a different exercise with nothing
ticked. It could also open on Today, away from the workout. In our test the sets were still saved, but nobody could see
that. We cannot prove that this is exactly what the tester saw, so it is the first thing to check with them.

**What changed**

- The place in the workout is saved with it. Coming back shows the same exercise with the same ticks.
- An app that was closed during a workout opens on the workout, and not on Today. After 30 minutes without a tick it opens on
  Today, which asks whether everything is alright.
- The last changes are sent to the account at the moment somebody leaves the app.

**Accepted when**

- [x] After a reload, after the app was closed, and after a visit to Today, the same exercise shows the same ticks.

### 6. Cardio has no timer

**What we heard.** Cardio has no timer or counter.

**Problem.** The app asked for ten minutes and left people to count them. They could not see how far they were or when to slow
down.

**Cause.** Cardio was a form to fill in afterwards.

**What changed**

- **Start the timer** opens one screen with a large countdown, the speed, and the calories so far.
- It says when to start slowly, go at a normal pace and slow down, with a beep at each change.
- It can be paused, stopped early with the minutes that were done, or made five minutes longer.
- It counts from the time it began, so it is right after leaving the app. The screen stays on.
- "I have done it already" is still there for cardio without the timer.

**Limits.** A phone does not let a web app beep while it is closed or the screen is off. The page says to keep it open. After 30
minutes without a touch the screen may switch off, and the time goes on.

**Accepted when**

- [x] The time is right after the app was closed and opened again.
- [x] Stopping early saves the minutes that were done, and not the plan.

### 7. An exercise is too hard

**What we heard.** One exercise became too hard for a tester who is new to the gym, and they did not know how to change it.

**Problem.** A beginner who cannot finish a set needs help at that moment. Without it they struggle on, which is how people
get hurt, or they give up.

**Cause.** The same hidden list as in point 1, gone after the first ticked set. Nothing offered less weight or fewer reps.

**What changed**

- **Too hard** offers the same exercise with about a fifth less weight, fewer reps, or up to three exercises that are no harder.
- It changes only the sets that are left. The next workout does not get harder either.
- An exercise of the same kind chosen here stays in the plan, because what is too hard today is too hard next week. Undo takes
  it back. One for another movement, or chosen away from the usual gym, is for today only.
- **It hurts** is separate. It says when to call 111 or 999, and offers something that does not load the same joints.

**Accepted when**

- [x] The buttons are there before, during and between sets.
- [x] "Too hard" never offers a harder exercise, and "It hurts" never one that loads the same joints.

## Tester feedback, round 2 (December 2026)

### 8. Nothing to enjoy at the end of a workout

**What we heard.** There is no reward after a workout. The app does not say which muscles were worked, or how it is going. A
language app that gives a sense of success after each lesson was named as the example.

**Problem.** The end of a workout is when somebody decides whether it was worth it. They got a page of text there, so the effort
felt unseen.

**Cause.** The summary was a record, and the celebration only came at the end of a whole day that earned a badge.

**What changed**

- A finished workout fills the screen with three short pages, each with one button:
  1. **Workout complete!** Sets done, weight lifted and calories, on competition plates.
  2. **The muscles you worked.** They light up on a drawn body, front and back, with the sets of the last seven days.
  3. **What went up.** Each exercise compared with the time before, new bests, milestones, this week's workouts, and the day's
     steps.
- The last button goes to the next step of the day. "See every set" opens the full list.
- Cardio and the last habit of the day get one page each.
- A workout that was ended early says "You showed up!".

**Limits.** All figures come from what was ticked. "You got stronger" needs a new best. More repetitions without one says "More
than last time", and a first workout says that it is the starting point. There are no points to collect and nothing to lose.
Yoga and Kegels keep their own closing page.

**Accepted when**

- [x] The three pages show the figures of the workout, on a screen of 320 pixels too.
- [x] The reward still comes the same day when the app was closed before it was seen, and it comes once.
- [x] Nothing moves for people who turned animations off.
- [ ] Both testers say that the end of a workout feels like success.

### 9. A new version is live, but the phone still shows the old one

**What we heard.** The reward of point 8 was live, and a tester could not see it.

**Cause.** The app fetched a new version in the background, and never moved to it while a workout was open. It also opens
straight at an unfinished workout, so it could stay on the old version until the workout was over.

**What changed.** Opening the app moves to the newest version on the phone, also halfway through a workout. A version that
arrives before anybody touches the screen is used at once. Nothing changes under somebody's fingers.

**Accepted when**

- [x] After opening the app during a workout, the new version runs and the ticked sets are still there.
- [ ] Both testers see a new version without doing anything for it.

### 10. Experienced people cannot build their own plan

**What we heard.** The guided plan is right for a beginner. Somebody who has trained for years, or coaches others, knows
what they want and could not enter it.

**Problem.** People could swap and add exercises within the coach's week, but not choose their weekdays, sets, reps and
rest, or train with an exercise that the library does not have.

**What changed.**

- "Build my own plan" shows a week of seven days. Tap a day, tick exercises, done. Sets, reps and rest are filled in and
  can be changed. A ready-made week is there to start from, and a day can be copied to another.
- Every exercise and yoga pose can be used, and found by the names gyms use, such as "lateral raise" or "RDL".
- Somebody can add an exercise of their own, with its muscles, equipment, reps, sets and rest. The app checks the name
  first: random words, things that are not exercise, links and rude words are refused, and an exercise that the library
  has is offered instead. A name with words that are new to the app needs a line on how it is done.
- The coach still sets the next weight, keeps count, and leaves out what does not fit the health answers.
- Beginners keep their guided plan and see only a quiet line under "Make it yours". Going back takes one tap, and the own
  week is kept.

**Limits.** The check reads words. It cannot tell whether an exercise is safe or done well.

**Accepted when**

- [x] A week can be built from nothing or from a ready-made one, saved, trained and left again.
- [x] A name that is not an exercise is refused with a reason.
- [x] Somebody who only does yoga can build a week of poses.
- [ ] An experienced lifter builds their real week without help.

## How we will know it worked

Ask both testers after their next two workouts, without helping them:

1. Could you change an exercise by yourself?
2. Did you ever think that sets were lost?
3. What happens when you press "End today's workout early"?
4. Did you know what to do after the last exercise?

The goal is a clear yes, or the right answer, from both on all four.

## Open points

- The difficulty of each exercise and the choice of alternatives are our own judgement. A trainer or physiotherapist should
  check them.
- The cardio beep, the screen staying on and coming back to the app need a check on real iPhones and Android phones.
