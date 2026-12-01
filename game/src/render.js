// Renderer: every pixel of Sage & Sprout, drawn on one canvas. No images, no
// fonts from the network — shapes, gradients and system fonts only, so the
// game renders identically anywhere.

import {
  CROPS, CROP_IDS, DAYS_PER_SEASON, MARIGOLD_BARKS,
  MISSIONS, SEASONS, SEASON_INFO, UPGRADES, WEATHER,
} from './data.js';
import {
  growthStageCounts, isMature, seasonFactor, seasonOf, stageOf,
} from './state.js';
import { MOISTURE_DRY } from './sim.js';
import { rightPanelLayout } from './layout.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

const FONT = '"Trebuchet MS", Verdana, sans-serif';
const INK = '#2e2a1e';
const PANEL = '#fff8e7';
const PANEL_EDGE = '#d9c49a';
const GREEN_DARK = '#2f5d3a';
const GREEN = '#4e8a4f';
const ACCENT = '#c96f3f';
const GOLD = '#f2c14e';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = PANEL) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, weight = 'normal', align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function soilColor(moisture) {
  // Pale dry sand -> rich dark loam as moisture rises.
  const t = moisture / 100;
  const r = Math.round(201 - (201 - 107) * t);
  const g = Math.round(160 - (160 - 74) * t);
  const b = Math.round(108 - (108 - 47) * t);
  return `rgb(${r},${g},${b})`;
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw one crop at its growth stage, centred at (cx, cy), size ~s. */
export function drawCrop(ctx, cropId, stage, cx, cy, s, time = 0) {
  const crop = CROPS[cropId];
  const sway = Math.sin(time / 600 + cx) * 1.5;
  ctx.save();
  ctx.translate(sway, 0);
  if (stage === 0) {
    // Seeds just sown: two dots and a first green shoot.
    ctx.fillStyle = '#5a3d24';
    ctx.beginPath();
    ctx.arc(cx - 6, cy + 6, 3, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy + 8, 3, 0, Math.PI * 2);
    ctx.fill();
    leaf(ctx, cx, cy + 4, s * 0.22, -0.4, crop.leaf);
    leaf(ctx, cx, cy + 4, s * 0.22, 0.4, crop.leaf);
  } else if (stage === 1) {
    leaf(ctx, cx, cy + 8, s * 0.4, -0.7, crop.leaf);
    leaf(ctx, cx, cy + 8, s * 0.4, 0, crop.leaf);
    leaf(ctx, cx, cy + 8, s * 0.4, 0.7, crop.leaf);
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 10);
    ctx.lineTo(cx, cy - s * 0.1);
    ctx.stroke();
  } else if (stage === 2) {
    drawCropBody(ctx, cropId, cx, cy, s, 0.65);
  } else {
    drawCropBody(ctx, cropId, cx, cy, s, 1);
    // Mature sparkle: a soft ring so "ready to harvest" reads at a glance.
    ctx.strokeStyle = 'rgba(242,193,78,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawCropBody(ctx, cropId, cx, cy, s, scale) {
  const crop = CROPS[cropId];
  const u = s * scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  if (cropId === 'radish') {
    leaf(ctx, 0, 6, u * 0.5, -0.8, crop.leaf);
    leaf(ctx, 0, 6, u * 0.5, 0, crop.leaf);
    leaf(ctx, 0, 6, u * 0.5, 0.8, crop.leaf);
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(0, u * 0.22, u * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(-u * 0.1, u * 0.12, u * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (cropId === 'lettuce') {
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      leaf(ctx, Math.cos(a) * u * 0.14, Math.sin(a) * u * 0.1 + u * 0.1, u * 0.5, a, i % 2 ? crop.leaf : crop.color);
    }
    ctx.fillStyle = '#c9e89a';
    ctx.beginPath();
    ctx.arc(0, u * 0.08, u * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (cropId === 'carrot') {
    leaf(ctx, 0, -u * 0.1, u * 0.55, -0.5, crop.leaf);
    leaf(ctx, 0, -u * 0.1, u * 0.55, 0.1, crop.leaf);
    leaf(ctx, 0, -u * 0.1, u * 0.55, 0.6, crop.leaf);
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.moveTo(-u * 0.2, u * 0.05);
    ctx.lineTo(u * 0.2, u * 0.05);
    ctx.lineTo(0, u * 0.45);
    ctx.closePath();
    ctx.fill();
  } else if (cropId === 'tomato') {
    ctx.fillStyle = '#3f7d3a';
    ctx.beginPath();
    ctx.arc(-u * 0.16, -u * 0.05, u * 0.26, 0, Math.PI * 2);
    ctx.arc(u * 0.16, -u * 0.05, u * 0.26, 0, Math.PI * 2);
    ctx.arc(0, u * 0.12, u * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.color;
    for (const [dx, dy] of [[-u * 0.14, u * 0.02], [u * 0.16, u * 0.08], [0, -u * 0.12]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, u * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cropId === 'pumpkin') {
    leaf(ctx, -u * 0.2, u * 0.1, u * 0.45, -0.9, crop.leaf);
    leaf(ctx, u * 0.2, u * 0.1, u * 0.45, 0.9, crop.leaf);
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.ellipse(0, u * 0.18, u * 0.42, u * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c25e12';
    ctx.lineWidth = 2;
    for (const dx of [-0.18, 0, 0.18]) {
      ctx.beginPath();
      ctx.ellipse(dx * u, u * 0.18, u * 0.1, u * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (cropId === 'strawberry') {
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.arc(-u * 0.15, 0, u * 0.26, 0, Math.PI * 2);
    ctx.arc(u * 0.15, 0, u * 0.26, 0, Math.PI * 2);
    ctx.arc(0, u * 0.14, u * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.color;
    for (const [dx, dy] of [[-u * 0.16, u * 0.1], [u * 0.14, u * 0.16], [0, -u * 0.02]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, u * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cropId === 'sunflower') {
    ctx.strokeStyle = '#4e7d3a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, u * 0.45);
    ctx.lineTo(0, -u * 0.2);
    ctx.stroke();
    leaf(ctx, 0, u * 0.2, u * 0.4, -0.8, crop.leaf);
    ctx.fillStyle = crop.color;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * u * 0.3, -u * 0.2 + Math.sin(a) * u * 0.3, u * 0.14, u * 0.07, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b4a2f';
    ctx.beginPath();
    ctx.arc(0, -u * 0.2, u * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWithered(ctx, cx, cy, s) {
  ctx.strokeStyle = '#8a6b3f';
  ctx.lineWidth = 3;
  for (const a of [-0.6, 0, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + 10);
    ctx.quadraticCurveTo(cx + Math.sin(a) * 14, cy - 6, cx + Math.sin(a) * 20, cy - 16);
    ctx.stroke();
  }
  text(ctx, '✕', cx, cy + 26, 16, '#8a6b3f', 'bold', 'center');
}

/** The gardener, Wren, standing with the watering can — the player's hands. */
function drawGardener(ctx, x, y, s, canTilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Boots + overalls
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(-14, 34, 12, 10);
  ctx.fillRect(2, 34, 12, 10);
  ctx.fillStyle = '#3f6fb5';
  ctx.fillRect(-13, 8, 26, 28);
  ctx.fillStyle = '#e8b04b';
  ctx.fillRect(-13, 8, 26, 6);
  // Arms + head
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(0, -12, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath();
  ctx.arc(0, -16, 13, Math.PI, 0);
  ctx.fill();
  // Straw hat
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -20, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-9, -30, 18, 11);
  // Watering can held out to the side
  ctx.save();
  ctx.translate(20, 6);
  ctx.rotate(canTilt);
  ctx.fillStyle = '#7fa8c9';
  roundRect(ctx, -4, -8, 22, 16, 5);
  ctx.fill();
  ctx.strokeStyle = '#5a7fa0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(18, -4);
  ctx.lineTo(34, -12);
  ctx.stroke();
  ctx.fillStyle = '#a8c8e0';
  ctx.beginPath();
  ctx.arc(36, -13, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawWateringCanIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 24, s / 24);
  ctx.fillStyle = '#7fa8c9';
  roundRect(ctx, -8, -6, 20, 14, 4);
  ctx.fill();
  ctx.strokeStyle = '#5a7fa0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(12, -2);
  ctx.lineTo(24, -9);
  ctx.stroke();
  ctx.fillStyle = '#a8c8e0';
  ctx.beginPath();
  ctx.arc(25, -10, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDroplet(ctx, x, y, s, color = '#4a90c2') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.6);
  ctx.quadraticCurveTo(x + s * 0.55, y + s * 0.1, x, y + s * 0.5);
  ctx.quadraticCurveTo(x - s * 0.55, y + s * 0.1, x, y - s * 0.6);
  ctx.fill();
}

// ---------------------------------------------------------------- top bar ---

function drawTopBar(ctx, game, ui) {
  ctx.fillStyle = GREEN_DARK;
  ctx.fillRect(0, 0, VIEW_W, 56);
  text(ctx, '🌱 Sage & Sprout', 16, 36, 24, '#fff8e7', 'bold');
  text(ctx, 'Willowbrook Garden', 250, 36, 14, '#cfe8c0');
  // Coins
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, 420, 10, 150, 36, 18);
  ctx.fill();
  text(ctx, '🪙', 436, 36, 20, '#fff', 'normal', 'left');
  text(ctx, `${game.coins}`, 464, 37, 22, GOLD, 'bold');
  text(ctx, 'coins', 520, 36, 13, '#fff8e7');
  // Season + day + weather
  const season = seasonOf(game);
  const info = SEASON_INFO[season];
  const w = WEATHER[game.weather];
  text(ctx, `${info.name} · Day ${game.day} of ${DAYS_PER_SEASON}`, 620, 30, 17, '#fff', 'bold', 'left');
  text(ctx, `${w.icon} ${w.name} · Season ${game.seasonCount}`, 620, 48, 13, '#cfe8c0', 'normal', 'left');
  // End Day button
  ctx.fillStyle = ACCENT;
  roundRect(ctx, 1000, 10, 130, 36, 18);
  ctx.fill();
  text(ctx, '🌙 End Day', 1065, 35, 17, '#fff', 'bold', 'center');
  // Mute
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  roundRect(ctx, 1140, 10, 44, 36, 10);
  ctx.fill();
  text(ctx, ui.muted ? '🔇' : '🔊', 1162, 36, 18, '#fff', 'normal', 'center');
}

// ------------------------------------------------------------- calendar ---

function drawCalendar(ctx, game) {
  const x = 256;
  const y = 64;
  const w = 748;
  const h = 46;
  panel(ctx, x, y, w, h);
  // Season tabs
  let tx = x + 10;
  for (const s of SEASONS) {
    const info = SEASON_INFO[s];
    const active = s === seasonOf(game);
    ctx.fillStyle = active ? info.color : '#e8dcc0';
    roundRect(ctx, tx, y + 8, 92, 30, 8);
    ctx.fill();
    text(ctx, info.name, tx + 46, y + 28, 13, active ? '#fff' : '#6b5a3a', 'bold', 'center');
    tx += 98;
  }
  // Day cells of the current season
  let dx = x + 412;
  for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
    const today = d === game.day;
    ctx.fillStyle = today ? GOLD : '#f0e6cc';
    ctx.strokeStyle = today ? ACCENT : PANEL_EDGE;
    ctx.lineWidth = today ? 3 : 1;
    roundRect(ctx, dx, y + 8, 24, 30, 6);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${d}`, dx + 12, y + 28, 13, INK, today ? 'bold' : 'normal', 'center');
    dx += 27;
  }
  // Forecast: today + next two days
  text(ctx, 'Forecast:', x + 610, y + 28, 13, '#6b5a3a', 'bold');
  game.forecast.forEach((fw, i) => {
    const f = WEATHER[fw];
    text(ctx, f.icon, x + 665 + i * 22, y + 28, 16, INK, 'normal', 'center');
  });
}

// ----------------------------------------------------------- left panel ---

function drawLeftPanel(ctx, game, ui) {
  const x = 12;
  const y = 64;
  const w = 232;
  const h = 672;
  panel(ctx, x, y, w, h);
  // Mrs. Marigold portrait
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x + 46, y + 46, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a8a8a';
  ctx.beginPath();
  ctx.arc(x + 46, y + 34, 30, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#b06a9b';
  ctx.beginPath();
  ctx.arc(x + 46, y + 18, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + 36, y + 44, 3, 0, Math.PI * 2);
  ctx.arc(x + 56, y + 44, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 46, y + 54, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  text(ctx, 'Mrs. Marigold', x + 86, y + 40, 16, INK, 'bold');
  text(ctx, 'Neighbour & friend', x + 86, y + 60, 12, '#6b5a3a');
  // Speech bubble
  ctx.fillStyle = '#fff';
  roundRect(ctx, x + 12, y + 88, w - 24, 74, 10);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const bark = ui.bark || MARIGOLD_BARKS[0];
  wrapText(ctx, bark, x + 22, y + 108, w - 44, 13, '#4a4030', 17);
  // Missions
  text(ctx, '📋 Contracts', x + 14, y + 192, 16, GREEN_DARK, 'bold');
  const active = MISSIONS.map((m, i) => ({ ...m, state: game.missions[i] }))
    .filter((m) => !m.state.done).slice(0, 4);
  const doneList = MISSIONS.map((m, i) => ({ ...m, state: game.missions[i] }))
    .filter((m) => m.state.done);
  let my = y + 210;
  for (const m of active) {
    const target = m.target.count ?? 1;
    const pct = Math.min(1, (m.state.progress || 0) / target);
    ctx.fillStyle = m.giver === 'Basil' ? '#fdf0d5' : '#f4ecd4';
    roundRect(ctx, x + 12, my, w - 24, 66, 8);
    ctx.fill();
    text(ctx, `${m.giver === 'Basil' ? '👨‍🍳' : m.giver === 'Festival' ? '🎪' : '🌼'} ${m.title}`, x + 20, my + 17, 13, INK, 'bold');
    wrapText(ctx, m.desc, x + 20, my + 33, w - 40, 11, '#6b5a3a', 13);
    ctx.fillStyle = '#e0d3ae';
    roundRect(ctx, x + 20, my + 54, w - 56, 6, 3);
    ctx.fill();
    ctx.fillStyle = GREEN;
    roundRect(ctx, x + 20, my + 54, (w - 56) * pct, 6, 3);
    ctx.fill();
    my += 74;
  }
  for (const m of doneList.slice(-2)) {
    text(ctx, `✓ ${m.title}`, x + 20, my + 14, 12, '#7a9b4e', 'bold');
    my += 20;
  }
  // Wren the gardener, watering can in hand, at the foot of the panel.
  drawGardener(ctx, x + 40, y + h - 92, 1.0, 0.06);
  text(ctx, 'Wren, the gardener', x + 100, y + h - 100, 14, INK, 'bold');
  text(ctx, 'Watering can in hand', x + 100, y + h - 80, 12, '#6b5a3a');
  // Season progress
  const seasonTotal = game.seasonCount;
  text(ctx, `Year ${Math.ceil(seasonTotal / 4)} · ${seasonTotal} season${seasonTotal > 1 ? 's' : ''} tended`, x + 14, y + h - 14, 12, '#6b5a3a');
}

// -------------------------------------------------------------- garden ---

const BED_X = [256, 642];
const BED_Y = [118, 430];
const BED_W = 362;
const BED_H = 296;

export function bedRect(bedIndex) {
  return {
    x: BED_X[bedIndex % 2],
    y: BED_Y[Math.floor(bedIndex / 2)],
    w: BED_W,
    h: BED_H,
  };
}

export function plotRect(bedIndex, plotIndex) {
  const bed = bedRect(bedIndex);
  const px = bed.x + 14 + (plotIndex % 3) * 114;
  const py = bed.y + 40 + Math.floor(plotIndex / 3) * 122;
  return { x: px, y: py, w: 106, h: 112 };
}

function drawGarden(ctx, game, ui, time) {
  for (let b = 0; b < game.beds.length; b += 1) {
    const bed = bedRect(b);
    // Wooden frame
    ctx.fillStyle = '#8a6b3f';
    roundRect(ctx, bed.x, bed.y, bed.w, bed.h, 12);
    ctx.fill();
    ctx.fillStyle = '#a8845a';
    roundRect(ctx, bed.x + 6, bed.y + 6, bed.w - 12, bed.h - 12, 9);
    ctx.fill();
    text(ctx, `Bed ${b + 1}${game.beds[b].greenhouse ? ' · Greenhouse 🌱' : ''}`, bed.x + 16, bed.y + 28, 15, '#fff', 'bold');
    const counts = [0, 0, 0, 0];
    for (const plot of game.beds[b].plots) if (plot.crop) counts[stageOf(plot)] += 1;
    const mature = counts[3];
    if (mature > 0) text(ctx, `✦ ${mature} ready`, bed.x + bed.w - 16, bed.y + 28, 13, GOLD, 'bold', 'right');
    for (let p = 0; p < game.beds[b].plots.length; p += 1) {
      drawPlot(ctx, game, b, p, ui, time);
    }
  }
}

function drawPlot(ctx, game, bedIndex, plotIndex, ui, time) {
  const plot = game.beds[bedIndex].plots[plotIndex];
  const r = plotRect(bedIndex, plotIndex);
  const hovered = ui.hoverBed === bedIndex && ui.hoverPlot === plotIndex;
  ctx.fillStyle = soilColor(plot.moisture);
  roundRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  // Soil ridges
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(r.x + 8, r.y + (r.h / 3) * i);
    ctx.lineTo(r.x + r.w - 8, r.y + (r.h / 3) * i);
    ctx.stroke();
  }
  if (plot.crop) {
    if (plot.withered) {
      drawWithered(ctx, r.x + r.w / 2, r.y + r.h / 2 - 6, 40);
      text(ctx, 'withered', r.x + r.w / 2, r.y + r.h - 8, 11, '#5a3d24', 'bold', 'center');
    } else {
      const stage = stageOf(plot);
      drawCrop(ctx, plot.crop, stage, r.x + r.w / 2, r.y + r.h / 2 - 4, 62, time);
      if (stage === 3) {
        text(ctx, 'READY', r.x + r.w / 2, r.y + r.h - 8, 12, GOLD, 'bold', 'center');
      } else {
        text(ctx, CROPS[plot.crop].name, r.x + r.w / 2, r.y + r.h - 8, 11, '#fff8e7', 'bold', 'center');
      }
    }
  } else {
    text(ctx, '+ plant', r.x + r.w / 2, r.y + r.h / 2 + 4, 12, 'rgba(255,248,231,0.75)', 'bold', 'center');
  }
  // Dry-soil droplet warning
  if (plot.moisture < MOISTURE_DRY && plot.crop && !plot.withered) {
    drawDroplet(ctx, r.x + r.w - 14, r.y + 16, 12);
  }
  // Moisture bar
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  roundRect(ctx, r.x + 8, r.y + r.h - 22, r.w - 16, 5, 2);
  ctx.fill();
  ctx.fillStyle = plot.moisture < MOISTURE_DRY ? '#e8862e' : '#4a90c2';
  roundRect(ctx, r.x + 8, r.y + r.h - 22, (r.w - 16) * (plot.moisture / 100), 5, 2);
  ctx.fill();
  if (hovered) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    roundRect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 10);
    ctx.stroke();
  }
}

// ------------------------------------------------------------ right panel ---

function drawRightPanel(ctx, game, ui) {
  const L = rightPanelLayout(game);
  const { x, y, w } = L;
  panel(ctx, x, y, w, L.h);
  // Tools
  text(ctx, '🧰 Tools', x + 14, L.toolsHeaderY, 16, GREEN_DARK, 'bold');
  const toolLabels = { plant: '🌱 Plant', water: '💧 Water', harvest: '🧺 Harvest', shovel: '⛏️ Shovel' };
  for (const t of L.tools) {
    const active = ui.tool === t.id;
    ctx.fillStyle = active ? GOLD : '#f0e6cc';
    ctx.strokeStyle = active ? ACCENT : PANEL_EDGE;
    ctx.lineWidth = active ? 3 : 1.5;
    roundRect(ctx, t.x, t.y, t.w, t.h, 9);
    ctx.fill();
    ctx.stroke();
    text(ctx, toolLabels[t.id], t.x + t.w / 2, t.y + 25, 14, INK, active ? 'bold' : 'normal', 'center');
  }
  // Seeds
  text(ctx, '🌰 Seed Inventory', x + 14, L.seedsHeaderY, 16, GREEN_DARK, 'bold');
  for (const row of L.seedRows) {
    const id = row.id;
    const crop = CROPS[id];
    const locked = crop.locked && !game.unlocked[id];
    const selected = ui.tool === 'plant' && ui.selectedSeed === id;
    ctx.fillStyle = selected ? '#fdf0d5' : '#f8f1de';
    ctx.strokeStyle = selected ? ACCENT : PANEL_EDGE;
    ctx.lineWidth = selected ? 2.5 : 1;
    roundRect(ctx, row.x, row.y, row.w, row.h, 7);
    ctx.fill();
    ctx.stroke();
    drawCrop(ctx, id, 2, row.x + 16, row.y + 13, 20, 0);
    text(ctx, crop.name, row.x + 32, row.y + 18, 13, locked ? '#9a8a6a' : INK, 'bold');
    text(ctx, locked ? '🔒 locked' : `${game.seeds[id]} seeds · ${crop.seedPrice}c`, row.x + row.w - 8, row.y + 18, 12, '#6b5a3a', 'normal', 'right');
  }
  // Harvest
  text(ctx, '🧺 Harvest Inventory', x + 14, L.harvestHeaderY, 16, GREEN_DARK, 'bold');
  if (L.emptyHarvest) {
    text(ctx, 'Nothing harvested yet —', x + 20, L.harvestHeaderY + 20, 12, '#9a8a6a');
    text(ctx, 'mature crops glow gold.', x + 20, L.harvestHeaderY + 36, 12, '#9a8a6a');
  }
  for (const row of L.harvestRows) {
    const id = row.id;
    const crop = CROPS[id];
    const n = game.harvest[id] || 0;
    ctx.fillStyle = '#f8f1de';
    roundRect(ctx, row.x, row.y, row.w, row.h, 7);
    ctx.fill();
    drawCrop(ctx, id, 3, row.x + 14, row.y + 12, 18, 0);
    text(ctx, `${crop.name} ×${n}`, row.x + 30, row.y + 17, 13, INK, 'bold');
    text(ctx, `sell ${crop.sellPrice}c each`, row.x + row.w - 8, row.y + 17, 12, '#6b5a3a', 'normal', 'right');
  }
  if (L.moreCount > 0) {
    text(ctx, `+ ${L.moreCount} more crop${L.moreCount > 1 ? 's' : ''} in the crate…`, x + 20, L.sellAll.y - 4, 12, '#6b5a3a');
  }
  // Sell all button
  const anyHarvest = !L.emptyHarvest;
  ctx.fillStyle = anyHarvest ? GREEN : '#b9ac8d';
  roundRect(ctx, L.sellAll.x, L.sellAll.y, L.sellAll.w, L.sellAll.h, 8);
  ctx.fill();
  text(ctx, '💰 Sell All Harvest', x + w / 2, L.sellAll.y + 21, 14, '#fff', 'bold', 'center');
  // Shop
  text(ctx, '🛒 Garden Shop', x + 14, L.shopHeaderY, 16, GREEN_DARK, 'bold');
  for (const row of L.shopRows) {
    const up = UPGRADES[row.id];
    const owned = game.upgrades[row.id];
    ctx.fillStyle = owned ? '#e8f0dc' : '#f8f1de';
    roundRect(ctx, row.x, row.y, row.w, row.h, 7);
    ctx.fill();
    text(ctx, owned ? `✓ ${up.name}` : `${up.name} — ${up.price}c`, row.x + 8, row.y + 17, 12, owned ? '#5a7d3a' : INK, 'bold');
  }
  // Season hint
  const season = seasonOf(game);
  const best = CROP_IDS.filter((id) => (CROPS[id].seasons[season] ?? 0) >= 1.5 && !(CROPS[id].locked && !game.unlocked[id]));
  text(ctx, `★ ${SEASON_INFO[season].name} stars: ${best.map((id) => CROPS[id].name).join(', ') || '—'}`, x + 14, L.hintY, 12, '#6b5a3a');
}

// ------------------------------------------------------------ bottom bar ---

function drawBottomBar(ctx, game, ui) {
  ctx.fillStyle = '#efe3c2';
  ctx.fillRect(0, 748, VIEW_W, 52);
  ctx.fillStyle = PANEL_EDGE;
  ctx.fillRect(0, 748, VIEW_W, 2);
  const last = game.log.slice(-2);
  last.forEach((line, i) => {
    text(ctx, line, 16, 770 + i * 18, 13, '#4a4030');
  });
  const counts = growthStageCounts(game);
  text(ctx, `Sprouts ${counts[1]} · Growing ${counts[2]} · Ready ${counts[3]}`, 900, 770, 13, GREEN_DARK, 'bold');
  text(ctx, ui.tip || 'Tip: water before noon, or the sun drinks it first.', 900, 788, 12, '#6b5a3a');
}

// ------------------------------------------------------------------ text ---

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

// ---------------------------------------------------------------- screens ---

/** Full game frame (playing screen). */
export function drawGame(ctx, game, ui, time) {
  ctx.fillStyle = '#e9dcb8';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Soft sky band behind the garden
  const sky = ctx.createLinearGradient(0, 64, 0, 200);
  sky.addColorStop(0, SEASON_INFO[seasonOf(game)].sky);
  sky.addColorStop(1, '#e9dcb8');
  ctx.fillStyle = sky;
  ctx.fillRect(244, 64, 760, 140);
  drawTopBar(ctx, game, ui);
  drawCalendar(ctx, game);
  drawLeftPanel(ctx, game, ui);
  drawGarden(ctx, game, ui, time);
  drawRightPanel(ctx, game, ui);
  drawBottomBar(ctx, game, ui);
  // Particles (floating +coins / sparkles)
  for (const p of ui.particles || []) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    text(ctx, p.label, p.x, p.y - p.age * 0.5, 16, p.color, 'bold', 'center');
    ctx.globalAlpha = 1;
  }
  // Mouse-following watering can when the water tool is active
  if (ui.tool === 'water' && ui.mouseInside) {
    drawWateringCanIcon(ctx, ui.mouseX, ui.mouseY - 14, 34);
  }
}

/** Title screen: the garden at dawn, with the story. */
export function drawTitle(ctx, game, time) {
  drawGame(ctx, game, { tool: 'water', selectedSeed: 'radish', bark: MARIGOLD_BARKS[0], particles: [], mouseInside: false, muted: false }, time);
  ctx.fillStyle = 'rgba(46,42,30,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 180, 600, 380, 'rgba(255,248,231,0.97)');
  text(ctx, '🌱 Sage & Sprout', 640, 250, 44, GREEN_DARK, 'bold', 'center');
  text(ctx, 'A Willowbrook Garden', 640, 288, 22, ACCENT, 'bold', 'center');
  wrapText(ctx, 'Grandmother left you her hillside garden: three beds of tired soil, a brass watering can, and a neighbour who never stops talking. Grow the village\'s finest crops, fill Mrs. Marigold\'s contracts, and win the Harvest Festival.', 380, 330, 520, 16, '#4a4030', 23);
  text(ctx, 'Plant · Water · Harvest · Sell · Repeat', 640, 448, 16, INK, 'bold', 'center');
  text(ctx, 'Mouse to work the beds · 1-7 seeds · W water · H harvest', 640, 474, 13, '#6b5a3a', 'normal', 'center');
  ctx.fillStyle = GREEN;
  roundRect(ctx, 520, 500, 240, 44, 22);
  ctx.fill();
  text(ctx, '▶ Start Gardening', 640, 529, 18, '#fff', 'bold', 'center');
}

/** Day summary overlay after End Day. */
export function drawDaySummary(ctx, game, summary) {
  ctx.fillStyle = 'rgba(46,42,30,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 390, 220, 500, 300);
  text(ctx, `🌙 ${summary.dayLabel} ends`, 640, 268, 24, GREEN_DARK, 'bold', 'center');
  text(ctx, `${summary.grown} crops grew · ${summary.withered} withered`, 640, 306, 16, INK, 'normal', 'center');
  text(ctx, `Tomorrow: ${summary.weatherName} ${summary.weatherIcon}`, 640, 336, 16, INK, 'normal', 'center');
  const done = game.missions.filter((m) => m.done).length;
  text(ctx, `Missions complete: ${done} / 10`, 640, 366, 16, INK, 'normal', 'center');
  text(ctx, `Coins: ${game.coins}  ·  Harvested: ${Object.values(game.stats.harvested).reduce((a, b) => a + b, 0)}`, 640, 396, 16, INK, 'normal', 'center');
  ctx.fillStyle = GREEN;
  roundRect(ctx, 540, 430, 200, 40, 20);
  ctx.fill();
  text(ctx, '☀ Next Day', 640, 457, 17, '#fff', 'bold', 'center');
}

/** End screen after two years of tending. */
export function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(46,42,30,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 200, 600, 320);
  text(ctx, '🎪 The Garden Is Yours', 640, 268, 32, GREEN_DARK, 'bold', 'center');
  text(ctx, 'Two years in Willowbrook. The beds are rich,', 640, 312, 16, INK, 'normal', 'center');
  text(ctx, 'the stall is full, and Mrs. Marigold finally', 640, 336, 16, INK, 'normal', 'center');
  text(ctx, 'ran out of advice.', 640, 360, 16, INK, 'normal', 'center');
  const earned = game.stats.earned;
  const harvested = Object.values(game.stats.harvested).reduce((a, b) => a + b, 0);
  const done = game.missions.filter((m) => m.done).length;
  text(ctx, `Coins earned: ${earned} · Crops harvested: ${harvested} · Missions: ${done}/10`, 640, 410, 16, INK, 'bold', 'center');
  ctx.fillStyle = GREEN;
  roundRect(ctx, 520, 440, 240, 44, 22);
  ctx.fill();
  text(ctx, '↻ Garden Again', 640, 469, 18, '#fff', 'bold', 'center');
}
