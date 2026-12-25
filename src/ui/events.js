/**
 * One listener per event type for the whole page. Views say what should happen by name, and markup
 * refers to it: `data-action` on buttons, `data-form` on forms, `data-change` and `data-input` on fields.
 */
const handlers = { action: {}, form: {}, change: {}, input: {} };

function register(kind, entries) {
  for (const [name, handler] of Object.entries(entries)) {
    if (handlers[kind][name]) throw new Error(`Two handlers are named ${kind}:${name}`);
    handlers[kind][name] = handler;
  }
}

export const onActions = (entries) => register('action', entries);
export const onForms = (entries) => register('form', entries);
export const onChanges = (entries) => register('change', entries);
export const onInputs = (entries) => register('input', entries);

export function listenForEvents() {
  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (target) handlers.action[target.dataset.action]?.(target);
  });
  document.addEventListener('submit', (event) => {
    const name = event.target.dataset.form;
    if (!name) return;
    event.preventDefault();
    handlers.form[name]?.(event.target);
  });
  for (const kind of ['change', 'input']) {
    document.addEventListener(kind, (event) => {
      const name = event.target.closest(`[data-${kind}]`)?.dataset[kind];
      if (name) handlers[kind][name]?.(event.target);
    });
  }
}
