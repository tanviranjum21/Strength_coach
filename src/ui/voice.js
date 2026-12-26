/** Reads poses aloud with the phone's own voice, so nobody has to look at the screen. Off until asked for. */
import { readLocal, writeLocal } from '../services/storage.js';

const SETTING = 'voice';
export const canSpeak = () => 'speechSynthesis' in window;
export const isVoiceOn = () => canSpeak() && readLocal(SETTING) === true;

export const hush = () => canSpeak() && speechSynthesis.cancel();

export function setVoice(isOn) {
  writeLocal(SETTING, isOn);
  if (!isOn) hush();
}

export function speak(text) {
  if (!isVoiceOn()) return;
  hush();
  const words = new SpeechSynthesisUtterance(text);
  words.lang = 'en-GB';
  words.rate = 0.95;
  speechSynthesis.speak(words);
}
