/** One dialog for the whole page. Escape, the close button and a press outside all close it. */
import { onActions } from './events.js';
import { html } from './html.js';
import { playDemos } from './components/demo.js';

let dialog = null;

function createDialog() {
  const element = document.createElement('dialog');
  element.className = 'dialog';
  element.id = 'dialog';
  element.addEventListener('click', (event) => event.target === element && element.close());
  // An empty dialog leaves nothing playing out of sight.
  element.addEventListener('close', () => (element.innerHTML = ''));
  document.body.append(element);
  return element;
}

/** @param {unknown} content Must hold an element with the id `dialog-title`. */
export function openDialog(content, { isWide = false } = {}) {
  dialog ??= createDialog();
  dialog.classList.toggle('dialog--wide', isWide);
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.innerHTML = html`<div class="dialog__body">${content}</div>`;
  if (!dialog.open) dialog.showModal();
  playDemos();
}

export const closeDialog = () => dialog?.close();

onActions({ 'dialog:close': closeDialog });
addEventListener('hashchange', closeDialog);
