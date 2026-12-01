// Right-panel layout: one source of truth for where every button and row sits.
// The renderer draws from it and the input handler hit-tests from it, so the
// two can never drift apart.

import { CROP_IDS, UPGRADES } from './data.js';

export const PANEL_X = 1016;
export const PANEL_Y = 64;
export const PANEL_W = 252;
export const PANEL_H = 672;

const TOOL_IDS = ['plant', 'water', 'harvest', 'shovel'];

/**
 * Rects for the right panel, computed from the game (the harvest list grows
 * and shrinks). All coordinates are in game space (1280x800).
 */
export function rightPanelLayout(game) {
  const x = PANEL_X;
  const y = PANEL_Y;
  const w = PANEL_W;
  const tools = TOOL_IDS.map((id, i) => ({
    id,
    x: x + 12 + (i % 2) * 118,
    y: y + 36 + Math.floor(i / 2) * 44,
    w: 110,
    h: 38,
  }));
  const seedRows = CROP_IDS.map((id, i) => ({
    id,
    x: x + 12,
    y: y + 146 + i * 28,
    w: w - 24,
    h: 26,
  }));
  const harvestIds = CROP_IDS.filter((id) => (game.harvest[id] || 0) > 0);
  const shown = harvestIds.slice(0, 4);
  const harvestRows = shown.map((id, i) => ({
    id,
    x: x + 12,
    y: y + 362 + i * 26,
    w: w - 24,
    h: 24,
  }));
  let hyy = y + 362 + shown.length * 26;
  if (harvestIds.length > shown.length) hyy += 14; // "+N more crops" line
  if (harvestIds.length === 0) hyy += 40; // empty-state text, two lines
  const sellAll = { x: x + 12, y: hyy + 4, w: w - 24, h: 30 };
  const shopHeaderY = hyy + 4 + 30 + 10;
  const shopRows = Object.keys(UPGRADES).map((id, i) => ({
    id,
    x: x + 12,
    y: shopHeaderY + 22 + i * 26,
    w: w - 24,
    h: 24,
  }));
  return {
    x, y, w, h: PANEL_H,
    tools,
    toolsHeaderY: y + 26,
    seedsHeaderY: y + 136,
    seedRows,
    harvestHeaderY: y + 352,
    harvestRows,
    moreCount: harvestIds.length - shown.length,
    emptyHarvest: harvestIds.length === 0,
    sellAll,
    shopHeaderY,
    shopRows,
    hintY: y + PANEL_H - 12,
  };
}
