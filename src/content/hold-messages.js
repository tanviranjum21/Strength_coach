/** Shown in place of a workout until a doctor has cleared the person. Keys come from getHoldReason(). */
export const HOLD_MESSAGES = {
  symptoms: {
    title: 'See a doctor before you train',
    body: 'You told us about chest pain, fainting or breathlessness. Get that checked first, and ask if gentle walking is fine meanwhile. If you have chest pain now, call your emergency number.',
    confirm: 'A doctor has cleared me',
  },
  heart: {
    title: 'Ask your doctor or heart team first',
    body: 'Ask if strength training is fine for you, how hard you may work, and if there is anything to avoid. A cardiac rehab class is a great place to start.',
    confirm: 'They said yes',
  },
  pressureHigh: {
    title: 'Bring your blood pressure down first',
    body: 'At 160 over 100 or higher, lifting should wait. Contact your doctor soon. If a reading is 180 over 120 or higher and you feel unwell, get emergency help.',
    confirm: 'It is below 160 over 100 now',
  },
  pressureUnknown: {
    title: 'Check your blood pressure first',
    body: 'You need a recent reading before you lift. Many pharmacies and gyms can take one in a few minutes.',
    confirm: 'It is below 160 over 100',
  },
};
