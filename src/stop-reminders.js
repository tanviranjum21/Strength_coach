/** The page behind the "Stop these reminders" link in each email. Works without signing in. */
import { config } from './config.js';

const TOKEN = /^[0-9a-f-]{36}$/;
const button = document.querySelector('#stop');
const message = document.querySelector('#message');

button.addEventListener('click', async () => {
  button.disabled = true;
  try {
    const token = location.hash.slice(1);
    if (!TOKEN.test(token)) throw new Error('This link has no reminder code');
    const response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/stop_reminders`, {
      method: 'POST',
      headers: { apikey: config.supabaseKey, 'content-type': 'application/json' },
      body: JSON.stringify({ t: token }),
    });
    if (!response.ok) throw new Error(`Supabase answered ${response.status}`);
    message.textContent = 'Done. You can turn reminders on again in the app at any time.';
    button.hidden = true;
  } catch (error) {
    console.error(error);
    message.textContent =
      'That did not work. Open the link from the email again, or turn reminders off in the app under Workout days.';
    button.disabled = false;
  }
});
