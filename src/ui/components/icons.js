import { html } from '../html.js';

const HEART = 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z';
const DROP = 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z';
const DUMBBELL = 'M2 12h20M6 6v12M9 8v8M18 6v12M15 8v8';

/** Drawn on a 24 by 24 grid with a 2 unit line. */
const PATHS = {
  // Goals
  muscle: DUMBBELL,
  both: 'M3 12h4l2-6 4 12 2-6h6',
  fit: 'M14 4.5h.01M7 21l4-5 3 1v4M6 11l4-3 4 2 1 3h4M11 16l1-6',
  fat: 'M4 6h16v14H4zM8 10a5 5 0 0 1 8 0M12 12l2-3',
  health: HEART,
  // Conditions
  pre: DROP,
  t2: `${DROP}M9.5 14h5M12 11.5v5`,
  bp: 'M12 21a9 9 0 1 1 9-9M12 12l4-5M17 17h5',
  chol: 'M3 7c6 0 6 4 9 4s3-4 9-4M3 17c6 0 6-4 9-4s3 4 9 4',
  heart: `${HEART}M5 12h4l1.5-3 2.5 5 1.5-2H19`,
  // Interface
  check: 'M5 12.5l5 5L20 7',
  cross: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  next: 'M9 5l7 7-7 7',
  rest: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
};

export const icon = (name) => html`
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}" /></svg>
`;
