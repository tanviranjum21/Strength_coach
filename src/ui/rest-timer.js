/** The countdown between sets. Survives a reload, because phones close pages in the background. */
import { readLocal, writeLocal } from '../services/storage.js';
import { onActions } from './events.js';
import { $, html } from './html.js';

const HIDE_AFTER_SECONDS = 20;
let rest = readLocal('rest');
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

function chime() {
  if (!audio) return;
  for (const delay of [0, 0.25]) {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.value = 0.15;
    tone.connect(volume).connect(audio.destination);
    tone.start(audio.currentTime + delay);
    tone.stop(audio.currentTime + delay + 0.15);
  }
}

function setRest(next) {
  rest = next;
  writeLocal('rest', rest);
  tick();
}

export const startRest = (seconds) => setRest({ end: Date.now() + seconds * 1000 });
export const stopRest = () => setRest(null);

function tick() {
  const bar = $('#rest');
  if (!rest) {
    bar.hidden = true;
    return;
  }
  const left = Math.ceil((rest.end - Date.now()) / 1000);
  if (left < -HIDE_AFTER_SECONDS) return stopRest();
  if (bar.hidden) {
    bar.innerHTML = html`
      <span class="rest-timer__time" role="timer"></span>
      <span class="rest-timer__label">Rest</span>
      <button type="button" class="button button--ghost" data-action="rest:add">+30 s</button>
      <button type="button" class="button button--ghost" data-action="rest:skip">Skip</button>
    `;
    bar.hidden = false;
  }
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  $('.rest-timer__time', bar).textContent = left > 0 ? clock : 'Go';
  if (left <= 0 && !rest.rang) {
    rest.rang = true;
    chime();
  }
}

onActions({
  'rest:add': () => setRest({ end: Math.max(Date.now(), rest.end) + 30_000 }),
  'rest:skip': stopRest,
});

export const startRestClock = () => setInterval(tick, 250);
