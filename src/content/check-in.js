/** The words of the daily check-in. Answer keys are stored with workouts, so never rename them. */
import { SORE_JOINTS } from '../domain/check-in.js';
import { EXERCISE_BY_ID } from '../domain/exercises.js';
import { formatList, formatNumber } from './format.js';

export const PLACES = { g: 'Full gym', d: 'Dumbbells', b: 'No equipment' };
export const PLACE_SUMMARY = { g: 'in the gym', d: 'with dumbbells', b: 'with no equipment' };
export const FEELINGS = { strong: 'Strong', ok: 'Fine', tired: 'Tired or slept badly', ill: 'Unwell' };
export const SORE_CHOICES = {
  knee: 'Knees',
  back: 'Lower back',
  shoulder: 'Shoulders',
  legs: 'Leg muscles',
  upper: 'Upper body muscles',
};
export const SORE_NAMES = {
  knee: 'knees',
  back: 'lower back',
  shoulder: 'shoulders',
  legs: 'leg muscles',
  upper: 'upper body muscles',
};

const nameOf = (id) => EXERCISE_BY_ID[id].name;

/** Why one exercise differs from the plan, or null. */
export function describeSlotChange(slot, pushOn) {
  if (slot.insteadOf) {
    const why =
      slot.reason === 'place' ? 'to suit what you have' : `to spare your ${SORE_NAMES[slot.reason]}`;
    return `In place of ${nameOf(slot.insteadOf)}, ${why}.`;
  }
  if (slot.isExtra) return 'One extra set today, because you are well fuelled.';
  if (slot.ex === pushOn) return 'You feel strong, so get extra reps on the last set. Stop with one left.';
  return null;
}

/** What the coach did with the answers, most important first. */
export function describePlan(plan, checkIn) {
  const { slots, leftOut, neglected } = plan;
  const lines = [];
  if (plan.hasFewerSets) {
    lines.push(
      leftOut.length
        ? `${checkIn.time} minutes goes to what matters most today. Left out: ${formatList(leftOut.map(nameOf))}.`
        : `Every exercise stays, with fewer sets to fit ${checkIn.time} minutes.`,
    );
  }
  if (neglected) {
    const { done, planned, muscle, exercise } = neglected;
    lines.push(
      `${nameOf(exercise)} made the cut because your ${muscle.toLowerCase()} had ${formatNumber(done)} of ${formatNumber(planned)} planned sets in the last seven days.`,
    );
  }
  if (slots.some((slot) => slot.isExtra)) {
    lines.push('You had a big meal, so your first big lifts get one extra set. It is good fuel, not a debt.');
  }
  if (plan.hasShortRests) lines.push('Rests are shorter, so expect a rep or two fewer.');
  if (plan.isStarter)
    lines.push('The weight is lighter, because the warm-up is short. It will not count against you.');
  else if (plan.ease === 'day')
    lines.push(
      `Less weight and fewer sets while ${checkIn.feel === 'tired' ? 'you are tired' : 'your blood sugar is high'}. It will not count against you.`,
    );
  if (plan.ease === 'week') lines.push('This is already a lighter week, so it stays easy.');
  const joints = checkIn.sore.filter((area) => SORE_JOINTS.includes(area));
  if (joints.length) {
    lines.push(`Nothing here loads your ${formatList(joints.map((joint) => SORE_NAMES[joint]))} heavily.`);
  }
  const tender = [...new Set(slots.map((slot) => slot.tender).filter(Boolean))];
  if (tender.length) {
    lines.push(
      `One set fewer for your ${formatList(tender.map((group) => SORE_NAMES[group]))}. Normal soreness eases as you warm up.`,
    );
  }
  if (plan.swapped.some(({ reason }) => reason === 'place')) {
    lines.push('Swapped exercises are for today only. Your plan stays as it is.');
  }
  return lines;
}
