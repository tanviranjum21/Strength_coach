import { getName, getProfile } from '../../services/selectors.js';
import { save } from '../../services/store.js';
import { onForms } from '../events.js';
import { html } from '../html.js';
import { render } from '../router.js';
import { showToast } from '../toast.js';

export const nameForm = (label) => html`
  <form class="field name-form" data-form="name">
    <label for="name">${label}</label>
    <div class="field__row">
      <input
        id="name"
        name="name"
        autocomplete="given-name"
        maxlength="40"
        placeholder="First name"
        value="${getName()}"
      />
      <button class="button">Save</button>
    </div>
  </form>
`;

onForms({
  name(form) {
    const name = form.elements.name.value.trim();
    if (!name) return showToast('Enter a name first.');
    save('profile', { ...getProfile(), name });
    render();
    showToast(`Saved. Hey ${name}!`);
  },
});
