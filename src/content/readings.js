/** Words for blood pressure and blood sugar. The keys are stored with readings, so never rename them. */
import { formatNumber } from './format.js';

export const READING_TYPES = { bp: 'Blood pressure', glu: 'Blood sugar' };
export const SUGAR_UNITS = { mmol: 'mmol/L', mg: 'mg/dL' };
export const SUGAR_TIMES = { fasting: 'Before breakfast', after: 'After a meal', other: 'Another time' };

export const formatPressure = ([sys, dia]) => `${Math.round(sys)}/${Math.round(dia)}`;
export const formatReading = (reading) =>
  reading.type === 'bp'
    ? `${formatPressure([reading.sys, reading.dia])} mmHg`
    : `${formatNumber(reading.v)} ${SUGAR_UNITS[reading.unit]}`;

const LOW_SUGAR = {
  title: 'Treat this first',
  body: 'Your blood sugar is below 4. Take 15 to 20 g of fast sugar, such as four jelly babies or a small glass of fruit juice, and check again after 15 minutes. If it is still low, do the same again. If you feel confused or faint, or it will not come up, someone should call 999.',
  stops: true,
};

/** `stops` means no lifting until a newer reading allows it. */
export const READING_ADVICE = {
  bp: {
    urgent: {
      title: 'Sit down and measure again',
      body: 'Wait at least one minute, then take another reading. If you have chest pain, back pain, trouble breathing, numbness, weakness, or a change in sight or speech, call 999 now. If it stays this high without those, ask your GP for an urgent appointment today, or call 111.',
      stops: true,
    },
    high: {
      title: 'No lifting for now',
      body: 'At 160 over 100 or higher, lifting should wait. Rest for five minutes and measure again. If it stays there, contact your GP or a pharmacist soon.',
      stops: true,
    },
    low: {
      title: 'On the low side',
      body: 'This is normal for some people. If you feel dizzy or faint, skip today and tell your GP. If you feel fine, get up slowly after each exercise.',
    },
    ok: { title: 'Fine to train', body: 'Breathe out as you lift, and never hold your breath.' },
  },
  glu: {
    low: LOW_SUGAR,
    snack: {
      title: 'Have a snack first',
      body: 'Below 7, eat about 15 g of carbohydrate, such as a small banana or a slice of toast, before you start. Your medicine can bring blood sugar down further while you train.',
    },
    ok: { title: 'Fine to train', body: 'Drink some water, and check again afterwards if you usually do.' },
    easy: {
      title: 'Keep it easy today',
      body: 'Your blood sugar is high. Test for ketones if you can, and do not train if you have any or feel unwell. Otherwise drink water. Your workout is lighter today.',
    },
    high: {
      title: 'No workout for now',
      body: 'Your blood sugar is too high to train. Drink water, test for ketones if you can, and follow the plan your diabetes team gave you. If you feel sick, very thirsty, confused or short of breath, call 111 now, or 999 if it is severe.',
      stops: true,
    },
  },
};

/** For a good reading while something else still keeps workouts closed. */
export const STILL_WAITING = {
  title: 'This reading is fine',
  body: 'Your workouts are still waiting for something else. Today shows what to sort out first.',
};

export const HOW_TO_MEASURE = [
  'No exercise, coffee or smoking for 30 minutes before.',
  'Sit with your back supported and feet flat for five minutes, without talking.',
  'Rest your bare arm at heart height.',
  'Take two readings a minute apart, and log both.',
];
