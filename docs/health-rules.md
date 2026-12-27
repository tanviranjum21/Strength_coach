# Health rules

> These rules are general guidance taken from published statements. No clinician has reviewed them. If you know better
> evidence, please open an issue.

## Who must see a doctor first

Workouts stay closed until the person says the concern is settled. The first match is shown.

| Answer                                                                 | What happens                         |
| ---------------------------------------------------------------------- | ------------------------------------ |
| Chest pain, fainting, or breathless at rest or with light effort       | Closed until a doctor has cleared it |
| Heart disease, and no doctor or heart team has agreed to strength work | Closed until they agree              |
| High blood pressure with a last reading of 160 over 100 or higher      | Closed until it is lower             |
| High blood pressure and no known reading                               | Closed until it has been measured    |

Published limits for blood pressure differ. The app uses the stricter one.

## What changes in the plan

| Condition                             | Lifting                                                                                                                 | Cardio each week | Protein      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------ |
| Prediabetes                           | No change                                                                                                               | At least 150 min | 1.6 g per kg |
| Type 2 diabetes                       | No change. Low blood sugar reminders if the medicine can cause it                                                       | At least 150 min | 1.2 g per kg |
| High cholesterol                      | No change                                                                                                               | At least 150 min | 1.6 g per kg |
| High blood pressure, or heart disease | 10 to 15 reps or more, fewer sets, 30 s more rest, no long holds, no head-down or hardest exercises, three days at most | At least 150 min | 1.2 g per kg |

Cardio starts at 60 minutes for people new to training and rises by 20 minutes a week. The protein goal is lower
where kidney trouble is more common, and people with kidney disease are told to ask their GP.

The code is in [`src/domain/health.js`](../src/domain/health.js) and
[`src/domain/targets.js`](../src/domain/targets.js), and the tests in
[`tests/unit/health.test.js`](../tests/unit/health.test.js).

## Small steps and hard days

These are design choices, not medical advice. They follow two findings: habits took [66 days on
average](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit), with wide differences between people, and
missing one day made little difference.

- **Water** is never suggested with a heart condition, because some people are told to drink less. **A walk** is not
  suggested while somebody waits for a doctor.
- **A rough day** asks for one gentle thing and then counts as finished. Rest is an answer too: it is a day off, and the
  streak survives one of those.
- **Cardio** is a part of the weekly minutes: 10 to 15 after a workout, 10 to 40 on other days, and 10 when tired.
- **Three rough days in seven** show where to find help, as the NHS lists it: 999, 111 and the mental health option,
  Samaritans on 116 123 and SHOUT on 85258. The app does not diagnose and alerts nobody.
- A low mood in setup shows the same help at once.

## Lose fat, keep strength

No clinician has reviewed this programme.

- **Pace:** 0.5 to 1 kg a week, as the [NHS](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/keep-weight-off/)
  advises. After three weeks, an average loss above 1 kg a week over two weeks brings advice to eat more and ease off.
- **Not offered** in pregnancy, in the six months after a birth, under 18, when underweight, or to anybody with an eating
  disorder now or before, or with food and weight on their mind a lot. They are pointed to their GP and to Beat.
- **Insulin, tablets that can cause low blood sugar, or weight-loss injections:** it waits until their care team knows.
- **No calories for food,** no target date, and food is never something to work off. Calories used in training are an
  estimate that can be turned off ([below](#first-weights-cardio-and-calories)). The scales can be hidden everywhere but the
  GP report and the log.
- **Fasting:** with type 2 diabetes training is off on those days, and people are told to ask their care team first. For
  everybody else the smallest size is suggested. This is caution, not a published rule.

## First weights, cardio and calories

The code is in [`starting-weight.js`](../src/domain/starting-weight.js), [`cardio.js`](../src/domain/cardio.js) and
[`energy.js`](../src/domain/energy.js). Height, weight, age and sex are optional. What is missing is
asked for at the top of the check-in before a workout, and can be put off for a day. The weight is not asked for when the
scales are hidden.

- **First weight:** a share of body weight for each exercise. No published table exists for this, so the shares are our
  own judgement and are meant to be too light. For comparison, one bench press at full strength in the Cooper Clinic norms,
  as [republished here](https://fitnessnorms.pages.dev/strength/cooper-bench-press/trend/), falls from 1.06 of body weight
  in men aged 20 to 29 to 0.68 past 60. A new man starts with 0.35 for eight.
  - Women start at 0.65 of that for the upper body and 0.8 for the legs, because the gap is
    [larger in the upper body](https://pubmed.ncbi.nlm.nih.gov/36696264/). Sex not said counts the same.
  - Less from 40 (0.9), 50 (0.8) and 60 (0.7), on a gentle plan (0.9, and five reps to spare in place of three), and in
    pregnancy and the months after (0.75). More with experience (1.3 and 1.6).
  - Only a quarter of the weight above a BMI of 25 counts. Without a weight, 65 kg is assumed.
  - One answer corrects it: up to 25% more after "Easy", 10% less after "Very hard". On a gentle plan it goes up at the usual
    pace.
- **Cardio:** a walk on the treadmill or outside to begin with, or the bike with sore knees or a BMI of 30 or more. New people
  start at 5 km/h, or 4 when over 60, on a gentle plan or tired. After three times at one setting it goes up a little. It never
  turns a walk into a run, and a gentle plan stops at 5 km/h. The
  [UK guidelines](https://www.gov.uk/government/publications/physical-activity-guidelines-uk-chief-medical-officers-report/uk-chief-medical-officers-physical-activity-guidelines)
  set the weekly minutes. Effort is judged by talking, not by heart rate, because beta blockers slow the heart.
- **Calories:** every ticked set, cardio and yoga count, and Today and Progress show the total. Without a weight the figure
  is for 65 kg and says so. MET × weight × time, minus resting energy ([Mifflin-St Jeor](https://agris.fao.org/search/ar/records/65de26fe7c7033e84be9ee76)).
  MET values come from the [2024 Adult Compendium](https://pacompendium.com/), and running and slopes from the ACSM
  equations. The Compendium is for ages 19 to 59, so past 60 the figure is rougher. "Sport" and "Other" have none.
- **Calories are hidden** in pregnancy and the months after a birth, below a BMI of 18.5, for anybody who turns them off, and
  after an answer that stops the weight loss programme, because
  [calorie trackers go together with eating concerns](https://pubmed.ncbi.nlm.nih.gov/28214452/). They are never compared with
  food, and there is no target.

## When an exercise hurts

"It hurts" offers an exercise that does not load the same joints, and says when to get help. That text follows the NHS on
[sprains and strains](https://www.nhs.uk/conditions/sprains-and-strains/): 111 for pain, swelling or bruising that gets
worse, and 999 or A&E for a crack, numbness, tingling or a changed shape. The app adds chest pain, fainting and trouble
breathing to the 999 list. How hard each exercise is, in `src/domain/alternatives.js`, is our own judgement. No
physiotherapist has checked it.

## The daily check-in

Before each workout people say how today is. These are common coaching practice, not medical limits.

- **Sore joints:** no exercise marked as loading that joint heavily. People are told to skip anything that hurts, and
  to see a doctor or physiotherapist for sharp pain, swelling, numbness, or pain that lasts over a week.
- **Unwell:** no workout is offered.
- **Short on time:** rests are cut, except with high blood pressure or heart disease.
- **Feeling strong:** extra reps on one set, except for newcomers and those two conditions.

- **A treat:** a small one offers an easy 10-minute walk and leaves the workout alone. A big meal offers 15 minutes and,
  with time for the whole workout, one extra set on the first two big lifts.

A treat is never something to burn off, because exercise as payment for food is a known sign of disordered eating.
So nothing about a treat mentions calories, the extra sets apply to at most two big meals in any seven days, and the words say that one
treat undoes nothing. Newcomers, people with high blood pressure or heart disease, and anyone tired or sore
get no extra sets. People who are unwell or waiting for a doctor are offered no walk either. A short walk after eating
lowers the rise in blood sugar ([review, 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9325803/)). The extra set is
common coaching practice, not a medical rule. The code is in [`src/domain/treats.js`](../src/domain/treats.js).

The check-in never opens a workout that is waiting for a doctor. The code is in
[`src/domain/check-in.js`](../src/domain/check-in.js).

## Health readings

People can log blood pressure and blood sugar. Published limits differ, and the app uses the stricter one.

| Reading                                                                  | What happens                                                                                                                |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 180 over 120 or higher                                                   | Closed. Wait a minute and measure again. 999 for chest pain, stroke signs and similar, otherwise the GP the same day or 111 |
| 160 over 100 or higher                                                   | Closed for everybody until a lower reading                                                                                  |
| Below 90 over 60                                                         | Open. Skip today if dizzy or faint                                                                                          |
| Blood sugar under 4 mmol/L (72 mg/dL)                                    | Closed. 15 to 20 g of fast sugar, and check again after 15 minutes. 999 if it does not come up                              |
| Under 7 mmol/L (126), and the medicine can cause low blood sugar, or may | Open. 15 g of carbohydrate first                                                                                            |
| 13 mmol/L (234) or higher                                                | A lighter workout. No training with ketones or when unwell                                                                  |
| 16.7 mmol/L (300) or higher                                              | Closed                                                                                                                      |

A blood pressure reading counts until the next one, but one older than 30 days cannot open workouts. Blood sugar
counts for three hours. A good reading never lifts another reason to wait. Somebody without high blood pressure whose
latest days average 135 over 85 or higher, the UK line for high blood pressure at home, is asked to show the numbers to a
GP.

The comparison shows the first days against the latest. It does not claim that training caused the change. The code
is in [`src/domain/readings.js`](../src/domain/readings.js).

The limits were taken from search extracts of the pages below, not from reading each one in full. Check them against
the originals before relying on them.

## Yoga and pelvic floor training

The rules are in [`src/domain/practice.js`](../src/domain/practice.js), and what each pose asks of the body is in
[`src/domain/poses.js`](../src/domain/poses.js). A test builds every session the app can offer, for every mix of
answers, and checks that no pose breaks these rules:

| Answer                                                    | What changes                                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| High blood pressure or heart disease                      | Nothing head-down or with the legs up, and hard poses for 20 seconds at most                      |
| Glaucoma or eye pressure                                  | Nothing head-down or with the legs up                                                             |
| Osteoporosis                                              | No forward folds and nothing head-down                                                            |
| Sore knees, back or shoulders                             | No kneeling or deep bends; no folds or back bends; no weight on the arms or reaching up           |
| Pregnant                                                  | One programme: no lying on the back or front, nothing head-down, no back bends or one-leg balance |
| Gave birth, or had prostate surgery, in the last 6 months | One gentle programme without hard poses                                                           |
| Catheter in                                               | No yoga and no pelvic floor exercises until it is out                                             |
| Pelvic pain, or trouble starting to pee                   | No squeezes. Breathing that lets the pelvic floor go, and a GP                                    |
| Anything that puts lifting on hold                        | Yoga and pelvic floor work wait too                                                               |
| New numbness around the genitals, bottom or inner thighs  | Nothing opens, and the app says to go to A&E or call 999                                          |

A round of Kegels has long holds, quick lifts, one more exercise that changes every round, and belly breathing. The
rules are in [`src/domain/kegels.js`](../src/domain/kegels.js). Age, what somebody notices about their erections, and
when they leak choose that third exercise, the tips and the results shown. Which exercise suits which need is our own
reasoning from what each one trains, not a tested protocol. Nobody pregnant or in the first six months after a birth or
prostate surgery gets the bridge or, after either, the squat. The pillow squeeze is left out in pregnancy, and sore
knees rule out squats and sit to stand. Rare erections, or few in the morning, always come with advice to see a GP.

The 12-week plan, the inner thigh squeeze, the squat, the reverse Kegel and the ease-off rule follow a men's pelvic health
guide that the owner supplied. It starts at 3 seconds, 5 times, plus 5 quick squeezes, three rounds a day. It moves from
lying to sitting after 14 days of practice, to standing after 28 and to walking after 56, and reaches 10 seconds, 10
times, after 42. After 84 days, two rounds a day keep the strength. Days without practice do not count. The rest is never
shorter than the squeeze. When a round fades early, the next one drops a level. When a round aches, the next two days have
reverse Kegels only. The breathwork, knee fallouts, happy baby, hip drives and low lunge follow a men's routine from the Vibrant Pelvic Health video channel that the owner supplied. It alternates strength and release, counts as one round, and is not offered in pregnancy, soon after birth or prostate surgery, or when only relaxing is advised. Sore knees leave out the kneeling parts. Milestones come after 3, 14, 28, 56, 84 and 168 days with a round; how often to do the full routine is our own choice, and their results are what to expect, not a promise. Hospitals give slightly different numbers, and the app tells people to follow theirs.

The programmes for men and women differ because needs do: women are asked about periods, pregnancy, birth and menopause,
and men about prostate surgery and erections. Average differences in flexibility are small next to the differences
between people, so what somebody asks for, and what they last trained, choose the session. Anyone can see both.

These points came from search extracts of the pages below. The full leaflets have not been read, and a pelvic health
physiotherapist or a GP should review this section before it is relied on.

- Men: [North Bristol NHS](https://nbt.nhs.uk/our-services/a-z-services/physiotherapy/physiotherapy-patient-information/pelvic-floor-exercises-men/printable/print),
  [Gloucestershire Hospitals](https://www.gloshospitals.nhs.uk/documents/24093/Pelvic_floor_exercises_for_men_GHPI0322_07_25.pdf),
  [Prostate Cancer UK](https://prostatecanceruk.org/prostate-information/living-with-prostate-cancer/pelvic-floor-muscle-exercises/)
- Erections: [Dorey 2004](https://pubmed.ncbi.nlm.nih.gov/15527607/), 55 men: 40% normal, 35.5% better and 24.5% no better
  after 6 months. [NHS](https://www.nhs.uk/conditions/erection-problems-erectile-dysfunction/) on causes and when to see a GP
- Finishing too soon: [Pastore 2014](https://pubmed.ncbi.nlm.nih.gov/24883105/), 40 men, 33 gained control in 12 weeks, with
  electrical stimulation and biofeedback as well
- Leaks: [Cochrane 2018](https://www.cochrane.org/CD005654), women only, 67% against 29% cured or improved
- Women: [Cambridge University Hospitals](https://cuh.nhs.uk/patient-information/female-pelvic-floor-muscle-exercises),
  [NICE QS77](https://www.nice.org.uk/guidance/qs77/chapter/Quality-statement-4-Supervised-pelvic-floor-muscle-training)
- Tight or painful pelvic floor: [St George's](https://www.stgeorges.nhs.uk/wp-content/uploads/2025/05/PHP_PFR.pdf),
  [Royal United Hospitals Bath](https://www.ruh.nhs.uk/patients/patient_information/PHY046_Relaxing_the_Pelvic_Floor.pdf)
- Pregnancy: [NHS](https://www.nhs.uk/pregnancy/keeping-well/exercise/)
- Yoga safety: [NCCIH](https://www.nccih.nih.gov/health/yoga-effectiveness-and-safety)
- Period pain: [Cochrane](https://www.cochrane.org/CD004142), low-certainty evidence that exercise helps

## The UK

The app follows UK guidance where it exists: mmol/L first, 999, 111, GPs and pharmacists, 150 minutes of moderate
movement a week with hard minutes counted twice, five portions of fruit and veg, six to eight drinks, and seven to
nine hours of sleep. Several UK diabetes services use 14 mmol/L where the app uses 13, the lower of the two. Someone with heart disease is told to follow
their own fluid limit instead of the drinks goal.

## Sources

- NICE, [high blood pressure in adults, NG136](https://www.nice.org.uk/guidance/ng136), and NHS,
  [blood pressure test](https://www.nhs.uk/tests-and-treatments/blood-pressure-test/)
- Diabetes UK, [blood sugar levels and exercise](https://www.diabetes.org.uk/living-with-diabetes/exercise/blood-sugar-levels)
- UK Chief Medical Officers, [physical activity guidelines](https://www.gov.uk/government/publications/physical-activity-guidelines-uk-chief-medical-officers-report)
- NHS, [the Eatwell Guide](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/)
  and [Couch to 5K](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/)

- American Heart Association, resistance training and cardiovascular disease:
  [2023](https://www.ahajournals.org/doi/10.1161/CIR.0000000000001189),
  [2007](https://www.ahajournals.org/doi/10.1161/circulationaha.107.185214),
  [2000](https://www.ahajournals.org/doi/10.1161/01.cir.101.7.828)
- American Heart Association,
  [when to call for help](https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/when-to-call-911-for-high-blood-pressure)
  and [measuring at home](https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/monitoring-your-blood-pressure-at-home)
- [Contraindications to exercise in cardiovascular disease](https://pmc.ncbi.nlm.nih.gov/articles/PMC10959113/), 2024
- NHS, [low blood pressure](https://www.nhs.uk/conditions/low-blood-pressure-hypotension/)
- American Diabetes Association, [blood glucose and exercise](https://diabetes.org/health-wellness/fitness/blood-glucose-and-exercise)
  and Mayo Clinic, [when to monitor your blood sugar](https://www.mayoclinic.org/diseases-conditions/diabetes/in-depth/diabetes-and-exercise/art-20045697)
- American College of Sports Medicine and American Diabetes Association, activity and type 2 diabetes:
  [2010](https://pmc.ncbi.nlm.nih.gov/articles/PMC2992214),
  [2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC6908414/)
