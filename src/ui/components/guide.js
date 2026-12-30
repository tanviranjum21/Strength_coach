/** Everything about doing one exercise well: the demo, the cue and the three common mistakes. */
import { MISTAKES } from '../../content/mistakes.js';
import { EXERCISE_BY_ID } from '../../domain/exercises.js';
import { openDialog } from '../dialog.js';
import { onActions } from '../events.js';
import { html } from '../html.js';
import { demoPlayer, demoThumbnail } from './demo.js';
import { icon } from './icons.js';

/** @param {[mistake: string, fix: string][]} items */
export const mistakes = (items) => html`
  <ol class="mistakes">
    ${items.map(
      ([mistake, fix]) => html`
        <li>
          <p class="mistakes__wrong">${icon('cross')}<b>${mistake}</b></p>
          <p class="mistakes__fix">${icon('check')}<span>${fix}</span></p>
        </li>
      `,
    )}
  </ol>
`;

const mistakeList = (id) => mistakes(MISTAKES[id]);

/** The mistakes in three short lines, before the first set. A tap adds what to do about each. */
export const avoidList = (id) =>
  MISTAKES[id] &&
  html`
    <details class="avoid">
      <summary>
        <span class="avoid__title"><b>Avoid these 3 mistakes</b><u>How to fix them</u></span>
        ${MISTAKES[id].map(([mistake]) => html`<span class="avoid__line">${icon('cross')}${mistake}</span>`)}
      </summary>
      ${mistakeList(id)}
    </details>
  `;

export function openGuide(id, footer = null) {
  const { name, cue } = EXERCISE_BY_ID[id];
  openDialog(
    html`
      <header class="dialog__header">
        <h2 id="dialog-title">${name}</h2>
        <button type="button" class="button" data-action="dialog:close">Close</button>
      </header>
      <div class="guide">
        ${demoPlayer(id)}
        <div>
          ${cue && html`<p class="lead">${cue}</p>`} ${MISTAKES[id] && html`<h3>Three common mistakes</h3>`}
          ${MISTAKES[id] && mistakeList(id)} ${footer}
        </div>
      </div>
    `,
    { isWide: true },
  );
}

/** A small picture that opens the guide. */
export const guideButton = (id, action = 'guide:open') => html`
  <button
    type="button"
    class="thumbnail"
    data-action="${action}"
    data-id="${id}"
    aria-label="How to do ${EXERCISE_BY_ID[id].name}"
  >
    ${demoThumbnail(id)}
  </button>
`;

onActions({ 'guide:open': ({ dataset }) => openGuide(dataset.id) });
