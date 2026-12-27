/** Facts about a body that shape first weights, cardio and energy. All of them are optional. */

/** The middle of each age band asked at setup. */
const AGE_IN_BAND = { a18: 25, a30: 35, a40: 45, a50: 55, a60: 65 };
/** Between somebody's build and the average, where nothing is known. */
const DEFAULT_AGE = 45;
/** Stands in for a body weight that was not given. On the light side, so weights and calories are too. */
export const TYPICAL_KILOS = 65;
export const HEIGHT_LIMITS = [120, 230];
const CM_PER_INCH = 2.54;
const HEALTHY_BMI_TOP = 25;
const UNDERWEIGHT_BMI = 18.5;
/** Pregnancy, and the months after a birth. */
const EXPECTING = ['preg', 'baby6'];

export const getAge = (profile) => AGE_IN_BAND[profile.age ?? profile.care?.age] ?? DEFAULT_AGE;

/** 'm' or 'f', or undefined when not said. The answer given for yoga and Kegels counts too. */
export function getSex(profile) {
  const said = profile.sex ?? profile.care?.sex;
  return ['m', 'f'].includes(said) ? said : undefined;
}

export const getBmi = ({ height, kilos }) => (height && kilos ? kilos / (height / 100) ** 2 : null);

export const isExpecting = ({ care }) => EXPECTING.includes(care?.stage);

/**
 * The body weight to work strength out from. Strength does not grow in step with extra weight, so a quarter of what is
 * above the healthy range counts, as dietitians do with an "adjusted body weight".
 */
export function getStrengthWeight({ height, kilos }) {
  const top = height ? HEALTHY_BMI_TOP * (height / 100) ** 2 : 85;
  return kilos > top ? top + (kilos - top) / 4 : kilos;
}

/** Calories say more about food than about training to some people, so these never see them. */
export function showsCalories(profile) {
  const bmi = getBmi(profile);
  return !profile.hideCalories && !isExpecting(profile) && !(bmi && bmi < UNDERWEIGHT_BMI);
}

export const toFeet = (cm) => {
  const inches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(inches / 12), inches: inches % 12 };
};

/** @returns {number|null} Whole centimetres, or null when nobody is that tall. */
export function readHeight({ cm, feet, inches }) {
  const height = Math.round(feet ? (feet * 12 + (inches || 0)) * CM_PER_INCH : cm || 0);
  return height >= HEIGHT_LIMITS[0] && height <= HEIGHT_LIMITS[1] ? height : null;
}
