// Dawnbeds input: mouse clicks and keyboard play share one action path, so the
// bed cursor, the tool in hand and every button behave the same either way.

import { SEASON } from './config.js';
import { hitRegions, regionAt } from './render.js';

export function createInput(canvas, view, handlers) {
  const regions = hitRegions();

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
  }

  function onMove(event) {
    handlers.move(toLogical(event));
  }

  function onClick(event) {
    const point = toLogical(event);
    const region = regionAt(regions, point.x, point.y);
    handlers.click(region ? region.id : null, point);
  }

  function onKey(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    handlers.key(code);
  }

  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);

  return {
    moveCursor(dx, dy, current) {
      const col = Math.min(SEASON.cols - 1, Math.max(0, (current % SEASON.cols) + dx));
      const row = Math.min(SEASON.rows - 1, Math.max(0, Math.floor(current / SEASON.cols) + dy));
      return row * SEASON.cols + col;
    },
    destroy() {
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
    },
  };
}
