// The site moved from GitHub Pages to Vercel. Visitors to the old address are sent on, unless this browser still holds
// entries that were never sent to an account: browsers cannot carry those to a new address, so they must sign in first.
if (/\.github\.io$/.test(location.hostname)) {
  let waiting = false;
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('coach:dirty:') && Object.keys(JSON.parse(localStorage[k]) || {}).length) waiting = true; } catch {}
  if (waiting) window.MOVED = 'This site has moved to my-strength-coach.vercel.app.';
  else location.replace('https://my-strength-coach.vercel.app/' + location.hash);
}
