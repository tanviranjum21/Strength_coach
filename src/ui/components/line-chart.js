/** A line chart that redraws to fit its box, with a tooltip and a table for anyone who needs one. */
import { parseDateKey } from '../../domain/dates.js';
import { formatDay, formatNumber, formatShortDate } from '../../content/format.js';
import { $, html } from '../html.js';

const HEIGHT = 230;
const MARGIN = { top: 10, right: 14, bottom: 32, left: 44 };
const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200];
const MAX_GRID_LINES = 4;
/** Beyond this many points only the last one gets a dot. */
const MAX_DOTS = 40;

const observer = new ResizeObserver((entries) => entries.forEach(({ target }) => target.draw?.()));

function describeChange(first, last) {
  const change = last.value - first.value;
  if (Math.abs(change) <= 0.05) return `no change since ${formatDay(first.date)}`;
  return `${change > 0 ? 'up' : 'down'} ${formatNumber(Math.abs(change))} since ${formatDay(first.date)}`;
}

function getScale(points) {
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const step = STEPS.find((size) => (high - low || 2) / size <= MAX_GRID_LINES) ?? STEPS.at(-1);
  return {
    step,
    min: Math.floor((low - 0.01) / step) * step,
    max: Math.ceil((high + 0.01) / step) * step,
  };
}

function drawChart(svg, points) {
  const width = svg.clientWidth;
  if (!width) return [];
  const { step, min, max } = getScale(points);
  const start = parseDateKey(points[0].date).getTime();
  const span = parseDateKey(points.at(-1).date) - start;
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const toX = (date) => MARGIN.left + (span ? (parseDateKey(date) - start) / span : 0.5) * plotWidth;
  const toY = (value) => MARGIN.top + ((max - value) / (max - min)) * plotHeight;
  const positions = points.map((point) => ({ x: toX(point.date), y: toY(point.value) }));
  const gridValues = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
  const right = width - MARGIN.right;

  svg.innerHTML = html`
    ${gridValues.map(
      (value) => html`
        <line class="chart__grid" x1="${MARGIN.left}" x2="${right}" y1="${toY(value)}" y2="${toY(value)}" />
        <text class="chart__label" x="${MARGIN.left - 8}" y="${toY(value) + 5}" text-anchor="end">
          ${formatNumber(value)}
        </text>
      `,
    )}
    <text class="chart__label" x="${MARGIN.left}" y="${HEIGHT - 6}">${formatShortDate(points[0].date)}</text>
    <text class="chart__label" x="${right}" y="${HEIGHT - 6}" text-anchor="end">
      ${formatShortDate(points.at(-1).date)}
    </text>
    <polyline class="chart__line" points="${positions.map(({ x, y }) => `${x},${y}`).join(' ')}" />
    ${(points.length < MAX_DOTS ? positions : positions.slice(-1)).map(
      ({ x, y }) => html`<circle class="chart__dot" cx="${x}" cy="${y}" r="4.5" />`,
    )}
    <circle class="chart__marker" r="7" visibility="hidden" />
  `;
  return positions;
}

/**
 * @param {HTMLElement} container
 * @param {{ points: { date: string, value: number, detail?: string }[], unit: string, caption: string }} chart
 */
export function mountLineChart(container, { points, unit, caption }) {
  const first = points[0];
  const last = points.at(-1);
  const hasLine = points.length > 1;
  const range = `Line chart from ${formatNumber(first.value)} to ${formatNumber(last.value)} ${unit}`;
  container.innerHTML = html`
    <p class="cluster cluster--baseline">
      <span class="figure">${formatNumber(last.value)} ${unit}</span>
      ${hasLine && html`<span>${describeChange(first, last)}</span>`}
    </p>
    <p class="small muted">${caption}</p>
    ${
      hasLine
        ? html`
            <div class="chart">
              <svg role="img" aria-label="${range}"></svg>
              <div class="chart__tooltip" hidden></div>
            </div>
            <details>
              <summary>Show as a table</summary>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>${unit}</th>
                    <th>Sets</th>
                  </tr>
                </thead>
                <tbody>
                  ${points.toReversed().map(
                    (point) => html`
                      <tr>
                        <td>${formatDay(point.date)}</td>
                        <td>${formatNumber(point.value)}</td>
                        <td>${point.detail}</td>
                      </tr>
                    `,
                  )}
                </tbody>
              </table>
            </details>
          `
        : html`<p>The chart starts after a second entry.</p>`
    }
  `;
  if (!hasLine) return;

  const svg = $('svg', container);
  const tooltip = $('.chart__tooltip', container);
  let positions = [];
  svg.draw = () => (positions = drawChart(svg, points));

  function showNearest(event) {
    const x = event.clientX - svg.getBoundingClientRect().left;
    const distance = (i) => Math.abs(positions[i].x - x);
    const nearest = points.reduce((best, _, i) => (distance(i) < distance(best) ? i : best), 0);
    const point = points[nearest];
    const marker = $('.chart__marker', svg);
    marker.setAttribute('cx', positions[nearest].x);
    marker.setAttribute('cy', positions[nearest].y);
    marker.setAttribute('visibility', 'visible');
    tooltip.hidden = false;
    tooltip.textContent = `${formatDay(point.date)}: ${formatNumber(point.value)} ${unit}${point.detail ? ` (${point.detail})` : ''}`;
    const furthest = svg.clientWidth - tooltip.offsetWidth;
    const left = positions[nearest].x - tooltip.offsetWidth / 2;
    tooltip.style.left = `${Math.max(0, Math.min(furthest, left))}px`;
  }
  svg.addEventListener('pointermove', showNearest);
  svg.addEventListener('pointerdown', showNearest);
  svg.addEventListener('pointerleave', () => {
    tooltip.hidden = true;
    $('.chart__marker', svg).setAttribute('visibility', 'hidden');
  });
  svg.draw();
  observer.observe(svg);
}

/** Call before a screen with charts is redrawn. */
export const forgetCharts = () => observer.disconnect();
