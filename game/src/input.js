// Input: mouse + keyboard, mapped onto garden coordinates. The canvas is
// fixed at 1280x800 internally and scaled by CSS, so every event is
// re-scaled back into game space before hit-testing.

import { CROP_IDS } from './data.js';
import { bedRect, plotRect } from './render.js';
import { rightPanelLayout } from './layout.js';

export function toGameCoords(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * 1280,
    y: ((clientY - rect.top) / rect.height) * 800,
  };
}

/** Which plot (if any) sits under game coordinates (x, y). */
export function plotAt(game, x, y) {
  for (let b = 0; b < game.beds.length; b += 1) {
    for (let p = 0; p < game.beds[b].plots.length; p += 1) {
      const r = plotRect(b, p);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return { bed: b, plot: p };
      }
    }
  }
  return null;
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** Hit-test the clickable chrome: buttons and panels, in game coordinates. */
export function chromeAt(game, ui, x, y) {
  if (inRect(x, y, { x: 1000, y: 10, w: 130, h: 36 })) return 'endDay';
  if (inRect(x, y, { x: 1140, y: 10, w: 44, h: 36 })) return 'mute';
  // Title / summary / over screens handle their own big buttons.
  if (ui.screen !== 'play') return null;
  const L = rightPanelLayout(game);
  for (const t of L.tools) {
    if (inRect(x, y, t)) return `tool:${t.id}`;
  }
  for (const row of L.seedRows) {
    if (inRect(x, y, row)) return `seed:${row.id}`;
  }
  for (const row of L.harvestRows) {
    if (inRect(x, y, row)) return `sell:${row.id}`;
  }
  if (inRect(x, y, L.sellAll)) return 'sellAll';
  for (const row of L.shopRows) {
    if (inRect(x, y, row)) return `upgrade:${row.id}`;
  }
  return null;
}

/** Keyboard shortcuts: digits pick seeds, W/H/X pick tools, Enter ends the day. */
export function keyAction(event) {
  const k = event.key.toLowerCase();
  if (k >= '1' && k <= '7') return { type: 'seed', id: CROP_IDS[Number(k) - 1] };
  if (k === 'w') return { type: 'tool', id: 'water' };
  if (k === 'h') return { type: 'tool', id: 'harvest' };
  if (k === 'x') return { type: 'tool', id: 'shovel' };
  if (k === 'p') return { type: 'tool', id: 'plant' };
  if (k === 'enter') return { type: 'endDay' };
  if (k === 'm') return { type: 'mute' };
  return null;
}

export { bedRect };
