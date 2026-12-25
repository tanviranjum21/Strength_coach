/** The end of a loaded barbell. It gains one plate for each workout finished this week. */
import { html } from '../html.js';

const MAX_PLATES = 7;
const PLATE_WIDTH = 56;
const PLATE_GAP = 5;
const FIRST_PLATE_X = 128;
/** Competition colours, heaviest first: the bar itself supplies the red. */
const PLATE_COLOURS = ['blue', 'yellow', 'green', 'white', 'black', 'blue', 'yellow'];

const plateX = (index) => FIRST_PLATE_X + index * (PLATE_WIDTH + PLATE_GAP);

function loadedPlate(index, animation) {
  const x = plateX(index);
  const motion = { all: 'plate--slide', last: 'plate--slide' }[animation] ?? '';
  return html`
    <g
      class="plate plate--${PLATE_COLOURS[index]} ${motion}"
      style="--order:${animation === 'all' ? index : 0}"
    >
      <rect class="plate__face" x="${x}" y="18" width="${PLATE_WIDTH}" height="204" rx="12" />
      <rect class="plate__edge" x="${x + PLATE_WIDTH - 15}" y="18" width="15" height="204" rx="7" />
      <rect class="plate__shine" x="${x + 7}" y="28" width="7" height="184" rx="3.5" />
      <rect class="plate__shade" x="${x}" y="150" width="${PLATE_WIDTH}" height="72" rx="12" />
    </g>
  `;
}

const emptyPlate = (index) => html`
  <rect class="plate-gap" x="${plateX(index) + 2}" y="20" width="${PLATE_WIDTH - 4}" height="200" rx="11" />
`;

/**
 * @param {number} loaded
 * @param {number} total
 * @param {{ labels?: string[], animate?: 'all'|'last'|null }} [options]
 */
export function barbell(loaded, total, { labels = [], animate = null } = {}) {
  const slots = Math.min(MAX_PLATES, Math.max(loaded, total));
  const end = plateX(slots);
  const width = Math.max(480, end + 56);
  const animationFor = (index) => (animate === 'last' && index !== loaded - 1 ? null : animate);
  return html`
    <svg
      class="barbell"
      viewBox="0 0 ${width} ${labels.length ? 262 : 240}"
      role="img"
      aria-label="Barbell with ${loaded} of ${total} plates loaded"
    >
      <defs>
        <linearGradient id="steel" x2="0" y2="1">
          <stop stop-color="#fff" />
          <stop offset="1" stop-color="#8d8582" />
        </linearGradient>
      </defs>
      <rect x="0" y="111" width="110" height="18" fill="url(#steel)" />
      <rect x="100" y="104" width="${end - 66}" height="32" rx="4" fill="url(#steel)" />
      <rect x="96" y="82" width="24" height="76" rx="5" fill="url(#steel)" />
      ${Array.from({ length: slots }, (_, i) =>
        i < loaded ? loadedPlate(i, animationFor(i)) : emptyPlate(i),
      )}
      ${labels.slice(0, slots).map((label, i) => {
        const x = plateX(i) + PLATE_WIDTH / 2;
        return html`<text class="barbell__label" x="${x}" y="250">${label}</text>`;
      })}
    </svg>
  `;
}
