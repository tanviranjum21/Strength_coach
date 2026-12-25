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
where kidney trouble is more common, and people with kidney disease are told to ask their doctor.

The code is in [`src/domain/health.js`](../src/domain/health.js) and
[`src/domain/targets.js`](../src/domain/targets.js), and the tests in
[`tests/unit/health.test.js`](../tests/unit/health.test.js).

## The daily check-in

Before each workout people say how today is. These are common coaching practice, not medical limits.

- **Sore joints:** no exercise marked as loading that joint heavily. People are told to skip anything that hurts, and
  to see a doctor or physiotherapist for sharp pain, swelling, numbness, or pain that lasts over a week.
- **Unwell:** no workout is offered.
- **Short on time:** rests are cut, except with high blood pressure or heart disease.
- **Feeling strong:** extra reps on one set, except for newcomers and those two conditions.

The check-in never opens a workout that is waiting for a doctor. The code is in
[`src/domain/check-in.js`](../src/domain/check-in.js).

## Sources

- American Heart Association, resistance training and cardiovascular disease:
  [2023](https://www.ahajournals.org/doi/10.1161/CIR.0000000000001189),
  [2007](https://www.ahajournals.org/doi/10.1161/circulationaha.107.185214),
  [2000](https://www.ahajournals.org/doi/10.1161/01.cir.101.7.828)
- American College of Sports Medicine and American Diabetes Association, activity and type 2 diabetes:
  [2010](https://pmc.ncbi.nlm.nih.gov/articles/PMC2992214),
  [2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC6908414/)
