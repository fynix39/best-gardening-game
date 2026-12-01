// Simulation: every rule that changes the garden. Pure functions over the
// state object — no canvas, no DOM — so the autopilot and the tests run the
// exact same rules the player plays.

import {
  CROPS, DAYS_PER_SEASON, MISSIONS, SEASONS, SEASON_INFO, UPGRADES, WEATHER,
  WEATHER_TABLE,
} from './data.js';
import { mulberry32, pickWeighted, randInt } from './random.js';
import {
  isMature, newBed, seasonFactor, seasonOf, stageOf,
} from './state.js';

export const MOISTURE_DRY = 30; // below this, a crop does not grow today
export const MOISTURE_MAX = 100;
export const WATER_AMOUNT = 50;
export const DAILY_DRYING = 25;

function addLog(game, text) {
  game.log.push(text);
  if (game.log.length > 5) game.log.shift();
}

function bumpStat(game, table, cropId, amount = 1) {
  game.stats[table][cropId] = (game.stats[table][cropId] || 0) + amount;
}

export function missionTitle(id) {
  const mission = MISSIONS.find((m) => m.id === id);
  return mission ? mission.title : id;
}

/** Plant a seed in an empty plot. Returns a message for the log, or null. */
export function plantSeed(game, bedIndex, plotIndex, cropId) {
  const bed = game.beds[bedIndex];
  if (!bed) return null;
  const plot = bed.plots[plotIndex];
  if (!plot || plot.crop) return null;
  const crop = CROPS[cropId];
  if (!crop) return null;
  if (crop.locked && !game.unlocked[cropId]) return `Locked: finish ${missionTitle(crop.unlockMission)} first.`;
  if (game.seeds[cropId] <= 0) return `No ${crop.name} seeds — buy some at the shop.`;
  if (seasonFactor(game, cropId) === 0) return `${crop.name} will not grow in ${SEASON_INFO[seasonOf(game)].name}.`;
  game.seeds[cropId] -= 1;
  plot.crop = cropId;
  plot.growth = 0;
  plot.withered = false;
  plot.dryDays = 0;
  bumpStat(game, 'planted', cropId);
  checkMissions(game);
  return `Planted ${crop.name}.`;
}

/** Water one plot (or its neighbours too, with the brass can). */
export function waterPlot(game, bedIndex, plotIndex) {
  const bed = game.beds[bedIndex];
  if (!bed) return null;
  const targets = [[bedIndex, plotIndex]];
  if (game.upgrades.brassCan) {
    const cols = 3;
    const row = Math.floor(plotIndex / cols);
    const col = plotIndex % cols;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < 2 && c >= 0 && c < cols) targets.push([bedIndex, r * cols + c]);
    }
  }
  let watered = 0;
  for (const [b, p] of targets) {
    const plot = game.beds[b].plots[p];
    if (plot.moisture < MOISTURE_MAX) {
      plot.moisture = Math.min(MOISTURE_MAX, plot.moisture + WATER_AMOUNT);
      watered += 1;
    }
  }
  if (watered === 0) return 'Already soaked!';
  return game.upgrades.brassCan && watered > 1
    ? `Watered ${watered} plots with the brass can.`
    : 'Watered.';
}

/** Harvest a mature plot. Returns the yield (0 when nothing to harvest). */
export function harvestPlot(game, bedIndex, plotIndex) {
  const bed = game.beds[bedIndex];
  if (!bed) return 0;
  const plot = bed.plots[plotIndex];
  if (!plot || !plot.crop || !isMature(plot)) return 0;
  const cropId = plot.crop;
  const crop = CROPS[cropId];
  const factor = seasonFactor(game, cropId);
  const yieldCount = factor >= 2 ? 2 : 1;
  game.harvest[cropId] += yieldCount;
  bumpStat(game, 'harvested', cropId, yieldCount);
  game.stats.seasonHarvests += yieldCount;
  const key = `${cropId}:${seasonOf(game)}`;
  game.stats.seasonCrop[key] = (game.stats.seasonCrop[key] || 0) + yieldCount;
  game.stats.todayBasket[cropId] = (game.stats.todayBasket[cropId] || 0) + yieldCount;
  plot.crop = null;
  plot.growth = 0;
  plot.withered = false;
  plot.dryDays = 0;
  checkMissions(game);
  return yieldCount;
}

/** Clear a withered (or any planted) plot with the shovel. */
export function clearPlot(game, bedIndex, plotIndex) {
  const bed = game.beds[bedIndex];
  if (!bed) return null;
  const plot = bed.plots[plotIndex];
  if (!plot || !plot.crop) return null;
  const name = CROPS[plot.crop].name;
  plot.crop = null;
  plot.growth = 0;
  plot.withered = false;
  plot.dryDays = 0;
  return `Cleared the ${name}.`;
}

/** Sell harvested crops. `count` defaults to the whole crate. */
export function sellHarvest(game, cropId, count = Infinity) {
  const held = game.harvest[cropId] || 0;
  if (held <= 0) return `No ${CROPS[cropId].name} to sell.`;
  const amount = Math.min(held, count);
  const coins = amount * CROPS[cropId].sellPrice;
  game.harvest[cropId] -= amount;
  game.coins += coins;
  game.stats.earned += coins;
  bumpStat(game, 'sold', cropId, amount);
  game.stats.bestBanked = Math.max(game.stats.bestBanked, game.coins);
  checkMissions(game);
  return `Sold ${amount} ${CROPS[cropId].name} for ${coins} coins.`;
}

/** Buy seeds at the shop. */
export function buySeeds(game, cropId, count = 1) {
  const crop = CROPS[cropId];
  if (crop.locked && !game.unlocked[cropId]) return `${crop.name} is locked.`;
  const cost = crop.seedPrice * count;
  if (game.coins < cost) return `Need ${cost} coins for ${count} ${crop.name} seeds.`;
  game.coins -= cost;
  game.seeds[cropId] += count;
  return `Bought ${count} ${crop.name} seed${count > 1 ? 's' : ''}.`;
}

/** Buy an upgrade from the shop. */
export function buyUpgrade(game, upgradeId) {
  const upgrade = UPGRADES[upgradeId];
  if (!upgrade || game.upgrades[upgradeId]) return null;
  if (game.coins < upgrade.price) return `Need ${upgrade.price} coins for ${upgrade.name}.`;
  game.coins -= upgrade.price;
  game.upgrades[upgradeId] = true;
  if (upgradeId === 'fourthBed') game.beds.push(newBed());
  if (upgradeId === 'greenhouse') game.beds[0].greenhouse = true;
  addLog(game, `Bought ${upgrade.name}!`);
  return `${upgrade.name} — ${upgrade.desc}`;
}

/** Roll a day's weather for a season from the seeded stream. */
export function rollWeather(game, rng) {
  return pickWeighted(rng, WEATHER_TABLE[seasonOf(game)]);
}

/**
 * End the day: weather applies, crops grow or stall, soil dries, the season
 * may turn, and the forecast rolls forward. Deterministic for a fixed seed.
 */
export function advanceDay(game) {
  const rng = mulberry32(game.seed + game.seasonCount * 1000 + game.day * 17);
  const weather = WEATHER[game.weather];
  let grown = 0;
  let withered = 0;
  for (const bed of game.beds) {
    const beeBoost = bed.plots.some((p) => p.crop === 'sunflower' && stageOf(p) >= 2);
    for (const plot of bed.plots) {
      // Soil dries every day; the day's weather adds (rain) or takes (heatwave).
      plot.moisture = Math.max(0, Math.min(MOISTURE_MAX, plot.moisture - DAILY_DRYING + weather.moisture));
      if (!plot.crop) continue;
      const inGreenhouse = game.upgrades.greenhouse && bed.greenhouse;
      let factor = seasonFactor(game, plot.crop);
      if (factor === 0 && inGreenhouse) factor = 1;
      if (plot.moisture < MOISTURE_DRY || factor === 0) {
        if (plot.moisture < MOISTURE_DRY && factor > 0) {
          plot.dryDays = (plot.dryDays || 0) + 1;
          if (plot.dryDays >= 2 && !plot.withered) {
            plot.withered = true;
            withered += 1;
          }
        }
        continue;
      }
      plot.dryDays = 0;
      let gain = factor;
      if (game.upgrades.compost) gain *= 1.25;
      if (beeBoost && plot.crop !== 'sunflower') gain *= 1.25;
      gain *= weather.growth;
      plot.growth = Math.min(CROPS[plot.crop].days, plot.growth + gain);
      grown += 1;
    }
  }
  // A storm can flatten one random mature crop.
  if (game.weather === 'storm') {
    const mature = [];
    game.beds.forEach((bed, bi) => bed.plots.forEach((plot, pi) => {
      if (plot.crop && isMature(plot)) mature.push([bi, pi]);
    }));
    if (mature.length > 0 && rng() < 0.5) {
      const [bi, pi] = mature[randInt(rng, 0, mature.length - 1)];
      const name = CROPS[game.beds[bi].plots[pi].crop].name;
      game.beds[bi].plots[pi].crop = null;
      game.beds[bi].plots[pi].growth = 0;
      addLog(game, `The storm flattened a ${name}!`);
    }
  }
  game.stats.todayBasket = {};
  // Roll the next day.
  game.day += 1;
  if (game.day > DAYS_PER_SEASON) {
    game.day = 1;
    game.seasonIndex = (game.seasonIndex + 1) % SEASONS.length;
    game.seasonCount += 1;
    game.stats.seasonHarvests = 0;
    addLog(game, `${SEASON_INFO[seasonOf(game)].name} arrives — ${SEASON_INFO[seasonOf(game)].blurb}`);
    if (game.seasonCount > 8 && !game.festivalWon) {
      game.over = true;
      addLog(game, 'Two years in Willowbrook! The garden is yours now.');
    }
  }
  const nextRng = mulberry32(game.seed + game.seasonCount * 1000 + game.day * 17 + 5);
  game.weather = rollWeather(game, nextRng);
  game.forecast = [game.weather];
  for (let i = 1; i < 3; i += 1) {
    const frng = mulberry32(game.seed + game.seasonCount * 1000 + (game.day + i) * 17 + 5);
    game.forecast.push(rollWeather(game, frng));
  }
  if (grown > 0) addLog(game, `${grown} crop${grown > 1 ? 's' : ''} grew overnight.`);
  if (withered > 0) addLog(game, `${withered} crop${withered > 1 ? 's' : ''} withered in dry soil!`);
  checkMissions(game);
  return { grown, withered };
}

/** Recompute every mission's progress from the stats, pay out new completions. */
export function checkMissions(game) {
  for (const mission of MISSIONS) {
    const state = game.missions.find((m) => m.id === mission.id);
    if (!state || state.done) continue;
    const progress = missionProgress(game, mission);
    if (progress === true) {
      state.done = true;
      state.progress = 1;
      payMission(game, mission);
    } else {
      state.progress = progress;
      const target = mission.target.count ?? 1;
      if (progress >= target) {
        state.done = true;
        payMission(game, mission);
      }
    }
  }
}

function payMission(game, mission) {
  if (mission.reward.coins) game.coins += mission.reward.coins;
  if (mission.reward.unlock) {
    game.unlocked[mission.reward.unlock] = true;
    // A new crop arrives with a starter packet, so the player can try it now.
    game.seeds[mission.reward.unlock] = (game.seeds[mission.reward.unlock] || 0) + 4;
  }
  addLog(game, `Mission done: ${mission.title} (+${mission.reward.coins ?? 0} coins)`);
}

/** Current progress value for one mission (number, or true when complete). */
export function missionProgress(game, mission) {
  const t = mission.target;
  const s = game.stats;
  switch (t.kind) {
    case 'planted': return s.planted[t.crop] || 0;
    case 'harvested': return t.crop ? (s.harvested[t.crop] || 0) : totalHarvested(s);
    case 'sold': return s.sold[t.crop] || 0;
    case 'earned': return s.earned;
    case 'seasonHarvest': return s.seasonCrop[`${t.crop}:${t.season}`] || 0;
    case 'dailyBasket': {
      const needs = t.needs;
      let done = 0;
      for (const [crop, count] of Object.entries(needs)) {
        if ((s.todayBasket[crop] || 0) >= count) done += 1;
      }
      return done === Object.keys(needs).length ? true : done;
    }
    case 'banked': return game.coins;
    case 'seasonTotal': return s.seasonHarvests;
    default: return 0;
  }
}

function totalHarvested(stats) {
  return Object.values(stats.harvested).reduce((a, b) => a + b, 0);
}
