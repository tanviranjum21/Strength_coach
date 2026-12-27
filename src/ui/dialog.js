/** One dialog for the whole page. Escape, the close button and a press outside all close it. */
import { onActions } from './events.js';
import { html } from './html.js';
import { playDemos } from './components/demo.js';

let dialog = null;
/** The screen it is on. After navigate(), the address is already the new one. */
let shownAt = '';

function createDialog() {
  const element = document.createElement('dialog');
  element.className = 'dialog';
  element.id = 'dialog';
  element.addEventListener('click', (event) => event.target === element && element.close());
  // An empty dialog leaves nothing playing out of sight.
  element.addEventListener('close', () => element.open || (element.innerHTML = ''));
  document.body.append(element);
  return element;
}

/**
 * @param {unknown} content Must hold an element with the id `dialog-title`.
 * @param {{ isWide?: boolean, kind?: 'full' }} [options]
 */
export function openDialog(content, { isWide = false, kind } = {}) {
  dialog ??= createDialog();
  dialog.classList.toggle('dialog--wide', isWide);
  dialog.classList.toggle('dialog--full', kind === 'full');
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.innerHTML = html`<div class="dialog__body">${content}</div>`;
  if (!dialog.open) dialog.showModal();
  shownAt = location.hash;
  playDemos();
}

export const closeDialog = () => dialog?.close();

onActions({ 'dialog:close': closeDialog });
addEventListener('hashchange', () => location.hash !== shownAt && closeDialog());
