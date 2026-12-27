/** Draws a badge as a picture and hands it to the phone's own share sheet. Nothing is sent by the app itself. */
import { getBadgeColour } from './components/badge.js';

const SIZE = 1080;
const INK = '#17110f';
const PAPER = '#fff';

async function drawBadge(days, title) {
  const styles = getComputedStyle(document.documentElement);
  const colour = getBadgeColour(days);
  await Promise.all(
    ['700 300px', '600 60px'].map((font) => document.fonts.load(`${font} "Barlow Condensed"`)),
  );
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  const circle = (radius) => {
    context.beginPath();
    context.arc(SIZE / 2, 430, radius, 0, 2 * Math.PI);
  };
  const write = (text, y, size, weight = 700) => {
    context.font = `${weight} ${size}px "Barlow Condensed", sans-serif`;
    context.fillText(text, SIZE / 2, y, SIZE - 120);
  };

  context.fillStyle = styles.getPropertyValue('--red-600');
  context.fillRect(0, 0, SIZE, SIZE);
  circle(330);
  context.fillStyle = styles.getPropertyValue(`--plate-${colour}`);
  context.fill();
  circle(262);
  context.lineWidth = 12;
  context.strokeStyle = colour === 'yellow' ? 'rgb(0 0 0 / 0.3)' : 'rgb(255 255 255 / 0.5)';
  context.stroke();
  // The plate that is as red as the background needs an edge.
  circle(330);
  context.strokeStyle = PAPER;
  context.stroke();

  context.textAlign = 'center';
  context.fillStyle = colour === 'yellow' ? INK : PAPER;
  write(days, 535, 300);
  context.fillStyle = PAPER;
  write(title, 900, 96);
  write(`Strength Coach, ${location.host}`, 990, 46, 600);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/** @returns {Promise<'shared'|'saved'|'cancelled'>} */
export async function shareBadge(days, title) {
  const blob = await drawBadge(days, title);
  const file = new File([blob], `strength-coach-${days}-days.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return 'saved';
}
