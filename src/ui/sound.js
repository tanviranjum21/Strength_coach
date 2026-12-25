/** The sound and buzz of a timer. */
let audio = null;

/** Browsers only allow sound after a tap, so this is called from one. */
export function allowSound() {
  try {
    audio ??= new AudioContext();
    audio.resume();
  } catch {
    // No sound on this device. The countdown still shows.
  }
}

/** Felt but not heard. */
export const buzz = (times = 1) => navigator.vibrate?.(Array(times).fill([150, 100]).flat());

function beep(times) {
  buzz(times);
  if (!audio) return;
  for (let i = 0; i < times; i++) {
    const start = audio.currentTime + i * 0.25;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.value = 0.15;
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.15);
  }
}

export const chime = () => beep(2);
export const shortBeep = () => beep(1);
