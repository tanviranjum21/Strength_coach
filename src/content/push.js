/** What to say after somebody turns on or tests notifications. */
export const PUSH_PROBLEMS = {
  refused:
    'Your phone did not allow notifications. Allow them for Strength in your phone’s settings, then try again.',
  'not-ready': 'Notifications are not set up on this site yet.',
  failed: 'This device could not turn on notifications. Check your connection and try again.',
};

export const TEST_RESULTS = {
  sent: 'Sent. It should arrive within a minute.',
  wait: 'One was just sent. Wait a moment and try again.',
  'no-device': 'This device is not registered yet. Try again in a moment.',
  'signed-out': 'Sign in again first.',
};
