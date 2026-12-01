// Sage & Sprout — Willowbrook Garden: entry point. Wires the simulation,
// the renderer and the input together, runs the frame loop, and stages the
// deterministic screenshot scenes behind ?shot=.

import {
  CROPS, CROP_IDS, MARIGOLD_BARKS, BASIL_BARKS, SEASON_INFO, TIPS, WEATHER,
} from './data.js';
import { newGame, seasonOf } from './state.js';
import {
  advanceDay, buyUpgrade, clearPlot, harvestPlot, plantSeed,
  sellHarvest, waterPlot,
} from './sim.js';
import { drawDaySummary, drawGame, drawGameOver, drawTitle, VIEW_H, VIEW_W } from './render.js';
import { chromeAt, keyAction, plotAt, toGameCoords } from './input.js';
import { dawnChime, isMuted, sfx, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 7);

// --- state ---------------------------------------------------------------
let game;
let ui;
let summary = null;

function freshUi() {
  return {
    screen: 'title', // title | play | summary | over
    tool: 'water',
    selectedSeed: 'radish',
    hoverBed: -1,
    hoverPlot: -1,
    mouseX: 0,
    mouseY: 0,
    mouseInside: false,
    bark: MARIGOLD_BARKS[0],
    tip: TIPS[0],
    particles: [],
    muted: isMuted(),
    lastMissionCount: 0,
  };
}

function startGame(seed) {
  game = newGame(seed);
  ui = freshUi();
  ui.screen = 'play';
}

if (shotName) {
  // Screenshot mode: stage a deterministic scene and render it once, right
  // away, so a headless screenshot catches the finished frame.
  const staged = stageShot(shotName, shotSeed);
  game = staged.game;
  ui = staged.ui;
  ui.screen = shotName === 'night' ? 'summary' : (shotName === 'over' ? 'over' : 'play');
  if (staged.summary) summary = staged.summary;
  drawGame(ctx, game, ui, 1200);
  if (ui.screen === 'summary') drawDaySummary(ctx, game, summary);
  if (ui.screen === 'over') drawGameOver(ctx, game);
} else {
  game = newGame(20261202);
  ui = freshUi();
  requestAnimationFrame(loop);
}

// --- helpers ---------------------------------------------------------------
function addParticles(x, y, label, color = '#f2c14e') {
  ui.particles.push({ x, y, label, color, age: 0, life: 60 });
}

function setBark() {
  const done = game.missions.filter((m) => m.done).length;
  if (done > ui.lastMissionCount) {
    ui.lastMissionCount = done;
    ui.bark = done >= 7 ? BASIL_BARKS[done % BASIL_BARKS.length] : MARIGOLD_BARKS[done % MARIGOLD_BARKS.length];
    sfx.mission();
  }
}

function showTip() {
  ui.tip = TIPS[Math.floor(Math.random() * TIPS.length)];
}

// --- actions ---------------------------------------------------------------
function workPlot(bed, plot, button) {
  const plotState = game.beds[bed].plots[plot];
  if (button === 2) {
    const msg = clearPlot(game, bed, plot);
    if (msg) { game.log.push(msg); sfx.click(); }
    return;
  }
  if (ui.tool === 'water') {
    const msg = waterPlot(game, bed, plot);
    if (msg) {
      game.log.push(msg);
      sfx.water();
      setBark();
    }
    return;
  }
  if (ui.tool === 'harvest') {
    const cropName = plotState.crop ? CROPS[plotState.crop].name : 'crop';
    const got = harvestPlot(game, bed, plot);
    if (got > 0) {
      sfx.harvest();
      game.log.push(`Harvested ${got} ${cropName}.`);
      setBark();
    } else if (plotState.crop) {
      game.log.push('Not ripe yet — give it another day or two.');
      sfx.error();
    }
    return;
  }
  if (ui.tool === 'shovel') {
    const msg = clearPlot(game, bed, plot);
    if (msg) { game.log.push(msg); sfx.click(); }
    return;
  }
  // Plant tool (default).
  const msg = plantSeed(game, bed, plot, ui.selectedSeed);
  if (msg) {
    game.log.push(msg);
    if (msg.startsWith('Planted')) {
      sfx.plant();
      setBark();
    } else {
      sfx.error();
    }
  }
}

function endDay() {
  const before = game.missions.filter((m) => m.done).length;
  const result = advanceDay(game);
  ui.lastMissionCount = before;
  setBark();
  sfx.dayEnd();
  dawnChime();
  summary = {
    dayLabel: `Day ${game.day} · ${SEASON_INFO[seasonOf(game)].name}`,
    grown: result.grown,
    withered: result.withered,
    weatherName: WEATHER[game.weather].name,
    weatherIcon: WEATHER[game.weather].icon,
  };
  ui.screen = game.over ? 'over' : 'summary';
  showTip();
}

function handleChrome(action) {
  if (!action) return false;
  if (action === 'endDay') { endDay(); return true; }
  if (action === 'mute') { ui.muted = toggleMute(); return true; }
  if (action === 'sellAll') {
    let total = 0;
    for (const id of CROP_IDS) {
      if ((game.harvest[id] || 0) > 0) {
        const before = game.coins;
        sellHarvest(game, id);
        total += game.coins - before;
      }
    }
    if (total > 0) { sfx.coin(); game.log.push(`Sold the whole harvest for ${total} coins.`); }
    return true;
  }
  if (action.startsWith('tool:')) { ui.tool = action.slice(5); sfx.click(); return true; }
  if (action.startsWith('seed:')) {
    ui.selectedSeed = action.slice(5);
    ui.tool = 'plant';
    sfx.click();
    return true;
  }
  if (action.startsWith('sell:')) {
    const msg = sellHarvest(action.slice(5));
    if (msg) { game.log.push(msg); sfx.coin(); }
    return true;
  }
  if (action.startsWith('upgrade:')) {
    const msg = buyUpgrade(game, action.slice(8));
    if (msg) { game.log.push(msg); sfx.coin(); }
    return true;
  }
  return false;
}

// --- events ---------------------------------------------------------------
canvas.addEventListener('mousemove', (event) => {
  const pos = toGameCoords(canvas, event.clientX, event.clientY);
  ui.mouseX = pos.x;
  ui.mouseY = pos.y;
  ui.mouseInside = true;
  const hit = plotAt(game, pos.x, pos.y);
  ui.hoverBed = hit ? hit.bed : -1;
  ui.hoverPlot = hit ? hit.plot : -1;
});

canvas.addEventListener('mouseleave', () => {
  ui.mouseInside = false;
  ui.hoverBed = -1;
  ui.hoverPlot = -1;
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

canvas.addEventListener('mousedown', (event) => {
  if (ui.screen === 'title') {
    const pos = toGameCoords(canvas, event.clientX, event.clientY);
    if (pos.x >= 520 && pos.x <= 760 && pos.y >= 500 && pos.y <= 544) {
      ui.screen = 'play';
      sfx.click();
      dawnChime();
    }
    return;
  }
  if (ui.screen === 'summary') {
    const pos = toGameCoords(canvas, event.clientX, event.clientY);
    if (pos.x >= 540 && pos.x <= 740 && pos.y >= 430 && pos.y <= 470) {
      ui.screen = 'play';
      sfx.click();
    }
    return;
  }
  if (ui.screen === 'over') {
    const pos = toGameCoords(canvas, event.clientX, event.clientY);
    if (pos.x >= 520 && pos.x <= 760 && pos.y >= 440 && pos.y <= 484) startGame(20261202);
    return;
  }
  const pos = toGameCoords(canvas, event.clientX, event.clientY);
  if (handleChrome(chromeAt(game, ui, pos.x, pos.y))) return;
  const hit = plotAt(game, pos.x, pos.y);
  if (hit) workPlot(hit.bed, hit.plot, event.button);
});

window.addEventListener('keydown', (event) => {
  if (ui.screen !== 'play') {
    if (event.key === 'Enter' && ui.screen === 'title') { ui.screen = 'play'; sfx.click(); }
    else if (event.key === 'Enter' && ui.screen === 'summary') ui.screen = 'play';
    return;
  }
  const action = keyAction(event);
  if (!action) return;
  if (action.type === 'seed') { ui.selectedSeed = action.id; ui.tool = 'plant'; sfx.click(); }
  if (action.type === 'tool') { ui.tool = action.id; sfx.click(); }
  if (action.type === 'endDay') endDay();
  if (action.type === 'mute') ui.muted = toggleMute();
});

// --- loop ---------------------------------------------------------------
let start = performance.now();
function loop(now) {
  const time = now - start;
  for (const p of ui.particles) p.age += 1;
  ui.particles = ui.particles.filter((p) => p.age < p.life);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (ui.screen === 'title') drawTitle(ctx, game, time);
  else if (ui.screen === 'summary') { drawGame(ctx, game, ui, time); drawDaySummary(ctx, game, summary); }
  else if (ui.screen === 'over') { drawGame(ctx, game, ui, time); drawGameOver(ctx, game); }
  else drawGame(ctx, game, ui, time);
  requestAnimationFrame(loop);
}
