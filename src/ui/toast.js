import { $ } from './html.js';

const SHORT_MS = 4000;
const WITH_UNDO_MS = 8000;
let timer = 0;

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
  clearTimeout(timer);
  timer = setTimeout(() => (toast.hidden = true), onUndo ? WITH_UNDO_MS : SHORT_MS);
}
