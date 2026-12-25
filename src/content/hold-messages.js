/** Shown in place of a workout until a doctor has cleared the person. Keys come from getHoldReason(). */
export const HOLD_MESSAGES = {
  symptoms: {
    title: 'See your GP before you train',
    body: 'You told us about chest pain, fainting or breathlessness. Get that checked first, and ask if gentle walking is fine meanwhile. If you have chest pain now, call 999.',
    confirm: 'A doctor has cleared me',
  },
  heart: {
    title: 'Ask your GP or heart team first',
    body: 'Ask if strength training is fine for you, how hard you may work, and if there is anything to avoid. An NHS cardiac rehab class is a great place to start.',
    confirm: 'They said yes',
  },
  pressureHigh: {
    title: 'Bring your blood pressure down first',
    body: 'At 160 over 100 or higher, lifting should wait. Contact your GP or a pharmacist soon. If a reading is 180 over 120 or higher, call 999 if you have chest pain or feel very unwell. Otherwise ask your GP for an urgent appointment today, or call 111.',
    confirm: 'It is below 160 over 100 now',
  },
  pressureUnknown: {
    title: 'Check your blood pressure first',
    body: 'You need a recent reading before you lift. Most pharmacies can take one in a few minutes. In England it is free from age 40, unless you already have high blood pressure.',
    confirm: 'It is below 160 over 100',
  },
};
