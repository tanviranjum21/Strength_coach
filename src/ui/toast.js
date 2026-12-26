import { $ } from './html.js';

const SHORT_MS = 4000;
const WITH_UNDO_MS = 8000;
let timer = 0;
/** The screen the message is for. After navigate(), the address is already the new one. */
let shownAt = '';

export function showToast(message, onUndo) {
  const toast = $('#toast');
  toast.textContent = message;
  if (onUndo) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Undo';
    button.addEventListener('click', () => {
      toast.hidden = true;
      onUndo();
    });
    toast.append(button);
  }
  toast.hidden = false;
  shownAt = location.hash;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.hidden = true), onUndo ? WITH_UNDO_MS : SHORT_MS);
}

/** Left behind on another screen, it would cover buttons there, such as Finish workout. */
addEventListener('hashchange', () => {
  if (location.hash !== shownAt) $('#toast').hidden = true;
});
