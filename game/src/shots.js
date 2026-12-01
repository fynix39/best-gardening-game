// Screenshot scenes: each one plays the real rules forward from a fresh game
// with a fixed seed, steered by a simple autopilot (water the dry beds,
// plant the best seed for the season, harvest what is ripe), so the frame is
// what a real game looks like and the same seed always gives the same frame.
//
// ?shot=cover  — a rich summer garden: every bed planted, crops at all four
//                stages, watering can in hand, full inventories, calendar on
//                Summer Day 4.
// ?shot=spring — spring morning, first plantings going in.
// ?shot=harvest— autumn harvest: mature pumpkins and tomatoes, crates full.
// ?shot=night  — the day summary after a long summer day.

import { CROP_IDS, CROPS, WEATHER } from './data.js';
import { newGame, seasonOf } from './state.js';
import {
  advanceDay, buySeeds, buyUpgrade, clearPlot, harvestPlot, plantSeed, sellHarvest,
  waterPlot,
} from './sim.js';

/** Best seed to plant today: highest season factor the player can afford. */
function bestCropFor(game) {
  const season = seasonOf(game);
  let best = null;
  let bestScore = -1;
  for (const id of CROP_IDS) {
    const crop = CROPS[id];
    if (crop.locked && !game.unlocked[id]) continue;
    if (game.seeds[id] <= 0) continue;
    const factor = crop.seasons[season] ?? 0;
    if (factor <= 0) continue;
    const score = factor * crop.sellPrice - crop.seedPrice;
    if (score > bestScore) {
      bestScore = score;
      best = id;
    }
  }
  return best;
}

/** One day of sensible play: water, harvest, plant, sell. */
export function autopilotDay(game) {
  for (let b = 0; b < game.beds.length; b += 1) {
    for (let p = 0; p < game.beds[b].plots.length; p += 1) {
      const plot = game.beds[b].plots[p];
      if (plot.crop && plot.moisture < 70) waterPlot(game, b, p);
    }
  }
  for (let b = 0; b < game.beds.length; b += 1) {
    for (let p = 0; p < game.beds[b].plots.length; p += 1) {
      const plot = game.beds[b].plots[p];
      if (plot.crop && plot.growth >= CROPS[plot.crop].days) harvestPlot(game, b, p);
      if (plot.withered) clearPlot(game, b, p);
    }
  }
  // Restock the seed box when coins allow (unlocked crops included).
  for (const id of CROP_IDS) {
    const crop = CROPS[id];
    if (crop.locked && !game.unlocked[id]) continue;
    while (game.seeds[id] < 3 && game.coins >= crop.seedPrice) buySeeds(game, id, 1);
  }
  for (let b = 0; b < game.beds.length; b += 1) {
    for (let p = 0; p < game.beds[b].plots.length; p += 1) {
      const plot = game.beds[b].plots[p];
      if (plot.crop) continue;
      const crop = bestCropFor(game);
      if (!crop) break;
      plantSeed(game, b, p, crop);
      waterPlot(game, b, p);
    }
  }
  // Sell most of the harvest, keep a couple for show.
  for (const id of CROP_IDS) {
    if ((game.harvest[id] || 0) > 2) sellHarvest(game, id, game.harvest[id] - 2);
  }
}

function runDays(game, n) {
  for (let i = 0; i < n; i += 1) {
    autopilotDay(game);
    advanceDay(game);
  }
}

/**
 * Let the garden ripen without harvesting: water everything, then end the
 * day. A crop planted a few days ago reaches maturity and stays visible.
 */
function ripenDays(game, n) {
  for (let i = 0; i < n; i += 1) {
    for (let b = 0; b < game.beds.length; b += 1) {
      for (let p = 0; p < game.beds[b].plots.length; p += 1) {
        const plot = game.beds[b].plots[p];
        if (plot.crop && plot.moisture < 70) waterPlot(game, b, p);
      }
    }
    advanceDay(game);
  }
}

/**
 * Stage a named scene on a fresh game and return the UI hints the renderer
 * needs (tool, selected seed, hovered plot, bark, screen).
 */
export function stageShot(name, seed = 7) {
  const game = newGame(seed);
  const ui = {
    tool: 'water', selectedSeed: 'tomato', hoverBed: 0, hoverPlot: 4,
    bark: 'Water before noon, or the sun drinks it first.',
    screen: 'play', particles: [], mouseInside: true, mouseX: 690, mouseY: 300,
    muted: true, tip: 'Tip: water before noon, or the sun drinks it first.',
  };
  if (name === 'spring') {
    ui.bark = 'Morning, sprout! The beds are waiting.';
    ui.selectedSeed = 'radish';
    runDays(game, 1);
    ripenDays(game, 1);
    return { game, ui };
  }
  if (name === 'harvest') {
    ui.bark = 'A tomato in summer? Worth its weight in gold.';
    ui.tool = 'harvest';
    ui.selectedSeed = 'pumpkin';
    // Play into autumn: buy the extra bed and the brass can on the way.
    runDays(game, 7); // end of spring
    buyUpgrade(game, 'fourthBed');
    runDays(game, 7); // summer -> autumn day 1
    buyUpgrade(game, 'brassCan');
    autopilotDay(game); // plants autumn stars (pumpkin, lettuce, carrot)
    ripenDays(game, 4); // autumn day 5: pumpkins ripe, tomatoes mid-growth
    return { game, ui };
  }
  if (name === 'night') {
    runDays(game, 7);
    runDays(game, 3);
    autopilotDay(game);
    const result = advanceDay(game);
    return {
      game, ui,
      summary: {
        dayLabel: `Day ${game.day} · ${seasonOf(game)}`,
        grown: result.grown, withered: result.withered,
        weatherName: WEATHER[game.weather].name, weatherIcon: WEATHER[game.weather].icon,
      },
    };
  }
  if (name === 'over') {
    // Two full years of tending, then the garden-is-yours screen.
    for (let i = 0; i < 56; i += 1) {
      autopilotDay(game);
      advanceDay(game);
      if (game.over) break;
    }
    ui.screen = 'over';
    return { game, ui };
  }
  // Default: cover — a rich summer garden on Summer Day 4.
  runDays(game, 7); // spring
  buyUpgrade(game, 'fourthBed');
  autopilotDay(game); // summer day 1: plants the summer stars
  // Stagger the planting so every stage shows: slow pumpkins in bed 3,
  // sown on day 1, will be sprouting; tomatoes sown on day 2 will be
  // mid-growth at cover time.
  for (let p = 0; p < 3; p += 1) {
    const plot = game.beds[2].plots[p];
    if (plot.crop) clearPlot(game, 2, p);
    if (game.seeds.pumpkin <= 0) buySeeds(game, 'pumpkin', 3);
    plantSeed(game, 2, p, 'pumpkin');
  }
  ripenDays(game, 1); // summer day 2
  for (let p = 3; p < 6; p += 1) {
    const plot = game.beds[1].plots[p];
    if (plot.crop) clearPlot(game, 1, p);
    if (game.seeds.tomato <= 0) buySeeds(game, 'tomato', 3);
    plantSeed(game, 1, p, 'tomato');
  }
  ripenDays(game, 2); // summer day 4: tomatoes mid-growth, rest ripe
  // Fresh row: harvest three ripe plots in the last bed and sow radishes,
  // so the cover shows every stage at once (seed, sprout, growing, ripe).
  const lastBed = game.beds.length - 1;
  for (let p = 0; p < 3; p += 1) {
    const plot = game.beds[lastBed].plots[p];
    if (plot.crop && plot.growth >= CROPS[plot.crop].days) harvestPlot(game, lastBed, p);
    if (!plot.crop) {
      if (game.seeds.radish <= 0) buySeeds(game, 'radish', 3);
      plantSeed(game, lastBed, p, 'radish');
    }
  }
  ui.hoverBed = 1;
  ui.hoverPlot = 4;
  ui.mouseX = 770;
  ui.mouseY = 300;
  return { game, ui };
}
