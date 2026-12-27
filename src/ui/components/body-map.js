/** The body from the front and from behind, with the muscles that were worked lit up. */
import { formatList } from '../../content/format.js';
import { html } from '../html.js';

const CENTRE = 50;

/** Both sides at once: `x` is measured from the middle. */
const pair = (x, y, rx, ry, turn = 0) =>
  [-1, 1].map(
    (side) =>
      html`<ellipse
        cx="${CENTRE + side * x}"
        cy="${y}"
        rx="${rx}"
        ry="${ry}"
        transform="rotate(${-side * turn} ${CENTRE + side * x} ${y})"
      />`,
  );

const FRONT = {
  Shoulders: () => pair(22, 43, 7, 7),
  Chest: () => pair(9.5, 51, 9, 7),
  Biceps: () => pair(27.5, 60, 4.2, 9, 13),
  Core: () => html`<rect x="42" y="62" width="16" height="32" rx="6" />`,
  Quads: () => pair(9.5, 121, 7, 19),
};
const BEHIND = {
  Shoulders: FRONT.Shoulders,
  Back: () => html`<path d="M36 42Q50 37 64 42L59 82Q50 88 41 82Z" />`,
  Triceps: FRONT.Biceps,
  Glutes: () => pair(8.5, 99, 8.5, 8),
  Hamstrings: () => pair(9.5, 127, 7, 16),
  Calves: () => pair(11, 162, 5.2, 13),
};

function view(muscles, shapes, x) {
  return html`
    <g transform="translate(${x} 0)">
      <g class="body-map__body">
        <circle cx="50" cy="15" r="10" />
        <path d="M45 22h10v12H45ZM27 40Q50 28 73 40L66 74L65 104H35L34 74Z" />
        <path class="body-map__arm" d="M27 44L21 70L17 98M73 44L79 70L83 98" />
        <path class="body-map__leg" d="M41 104L40 142M59 104L60 142" />
        <path class="body-map__shin" d="M40 142L39 186L35 189M60 142L61 186L65 189" />
      </g>
      ${Object.entries(shapes).map(([name, draw]) => {
        const index = muscles.findIndex((muscle) => muscle.name === name);
        const state = index < 0 ? 'rest' : muscles[index].isMain ? 'main' : 'helped';
        return html`<g class="body-map__muscle" data-state="${state}" style="--order:${index}">${draw()}</g>`;
      })}
    </g>
  `;
}

/** @param {{ name: string, isMain: boolean }[]} muscles */
export const bodyMap = (muscles) => html`
  <svg
    class="body-map"
    viewBox="0 0 220 198"
    role="img"
    aria-label="Muscles worked: ${formatList(muscles.map(({ name }) => name.toLowerCase()))}"
  >
    ${view(muscles, FRONT, 5)} ${view(muscles, BEHIND, 115)}
  </svg>
`;
