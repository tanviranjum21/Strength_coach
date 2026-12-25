/*
 * The site moved from GitHub Pages to Vercel. This runs before anything else and sends visitors on,
 * unless this browser holds entries that never reached an account. Browsers cannot carry those to a
 * new address, so the person is asked to create an account here first.
 */
(function redirectFromOldAddress() {
  const NEW_ADDRESS = 'https://my-strength-coach.vercel.app/';
  if (!location.hostname.endsWith('.github.io')) return;

  const hasUnsentEntries = Object.keys(localStorage)
    .filter((key) => key.startsWith('coach:dirty:'))
    .some((key) => {
      try {
        return Object.keys(JSON.parse(localStorage.getItem(key)) || {}).length > 0;
      } catch {
        return false;
      }
    });

  if (hasUnsentEntries) document.documentElement.dataset.moved = 'my-strength-coach.vercel.app';
  else location.replace(NEW_ADDRESS + location.hash);
})();
